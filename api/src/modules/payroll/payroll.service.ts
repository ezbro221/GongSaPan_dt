import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePeriodDto } from './dto/create-period.dto';

interface DailyMaxRow {
  worker_id: string;
  work_date: Date;
  daily_max: Decimal;
}

interface WorkerWageRow {
  worker_id: string;
  daily_wage: Decimal;
  override_wage: Decimal | null;
}

export interface PayrollItemCalc {
  worker_id:     string;
  worker_name:   string | undefined;
  trade_type:    string | null | undefined;
  weight_sum:    Decimal;
  daily_wage:    Decimal;
  supply_amount: Decimal;
  tax_rate:      Decimal;
  tax_amount:    Decimal;
  net_payment:   Decimal;
  weight_detail: Record<string, number>;
}

@Injectable()
export class PayrollService {
  private readonly TAX_RATE = new Decimal('0.0330');

  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 급여 기간 목록
  // ============================================================

  async findAll(tenantId: string) {
    return this.prisma.payrollPeriod.findMany({
      where: { tenant_id: tenantId },
      include: {
        _count: { select: { payroll_items: true } },
      },
      orderBy: { period_start: 'desc' },
    });
  }

  async findOne(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
      include: {
        payroll_items: {
          include: {
            worker: { select: { id: true, name: true, trade_type: true } },
          },
          orderBy: { worker: { name: 'asc' } },
        },
      },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    return period;
  }

  // ============================================================
  // 급여 기간 생성 (DRAFT)
  // ============================================================

  async createPeriod(tenantId: string, dto: CreatePeriodDto) {
    const start = new Date(dto.period_start);
    const end   = new Date(dto.period_end);

    if (start >= end) {
      throw new BadRequestException('종료일은 시작일보다 이후여야 합니다.');
    }

    const existing = await this.prisma.payrollPeriod.findUnique({
      where: {
        tenant_id_period_start_period_end: {
          tenant_id:    tenantId,
          period_start: start,
          period_end:   end,
        },
      },
    });
    if (existing) throw new ConflictException('같은 기간의 급여가 이미 존재합니다.');

    return this.prisma.payrollPeriod.create({
      data: { tenant_id: tenantId, period_start: start, period_end: end },
    });
  }

  // ============================================================
  // 급여 계산 (미리보기 + 실제 생성 공용 로직)
  // ============================================================

  private async calculate(tenantId: string, start: Date, end: Date): Promise<PayrollItemCalc[]> {
    // Step 1: 기간 내 모든 출근 기록 조회
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        tenant_id: tenantId,
        work_date: { gte: start, lte: end },
      },
      select: { worker_id: true, work_date: true, weight: true },
    });

    if (records.length === 0) return [];

    // Step 2: 날짜별 MAX weight → worker별 SUM (핵심 로직)
    // 하루에 여러 현장 출근 시 가장 큰 가중치 1개만 반영
    const dayMap = new Map<string, Decimal>(); // key: "workerId|date"

    for (const r of records) {
      const dateKey = r.work_date.toISOString().slice(0, 10);
      const key     = `${r.worker_id}|${dateKey}`;
      const current = dayMap.get(key) ?? new Decimal(0);
      if (new Decimal(r.weight).gt(current)) {
        dayMap.set(key, new Decimal(r.weight));
      }
    }

    // Step 3: worker별 weight_sum + weight_detail 집계
    const workerMap = new Map<string, { sum: Decimal; detail: Record<string, number> }>();
    for (const [key, maxWeight] of dayMap) {
      const [workerId, dateKey] = key.split('|');
      if (!workerMap.has(workerId)) {
        workerMap.set(workerId, { sum: new Decimal(0), detail: {} });
      }
      const entry = workerMap.get(workerId)!;
      entry.sum             = entry.sum.plus(maxWeight);
      entry.detail[dateKey] = Number(maxWeight);
    }

    const workerIds = [...workerMap.keys()];

    // Step 4: 작업자 정보 + 일당 조회 (override 우선)
    const workers = await this.prisma.worker.findMany({
      where: { id: { in: workerIds }, tenant_id: tenantId },
      select: {
        id: true, name: true, trade_type: true, daily_wage: true,
        site_workers: {
          where: { is_active: true, daily_wage_override: { not: null } },
          select: { daily_wage_override: true, assigned_date: true },
          orderBy: { assigned_date: 'desc' },
          take: 1,
        },
      },
    });

    // Step 5: 급여 항목 계산
    const items: PayrollItemCalc[] = [];
    for (const worker of workers) {
      const entry = workerMap.get(worker.id);
      if (!entry) continue;

      const effectiveWage = worker.site_workers[0]?.daily_wage_override ?? worker.daily_wage;
      const dailyWage     = new Decimal(effectiveWage);
      const supplyAmount  = entry.sum.times(dailyWage);
      const taxAmount     = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
      const netPayment    = supplyAmount.minus(taxAmount);

      items.push({
        worker_id:     worker.id,
        worker_name:   worker.name,
        trade_type:    worker.trade_type,
        weight_sum:    entry.sum,
        daily_wage:    dailyWage,
        supply_amount: supplyAmount,
        tax_rate:      this.TAX_RATE,
        tax_amount:    taxAmount,
        net_payment:   netPayment,
        weight_detail: entry.detail,
      });
    }

    return items.sort((a, b) => (a.worker_name ?? '').localeCompare(b.worker_name ?? ''));
  }

  // ============================================================
  // 미리보기 (저장 안 함)
  // ============================================================

  async preview(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');

    const items = await this.calculate(tenantId, period.period_start, period.period_end);

    const totalSupply = items.reduce((s, i) => s.plus(i.supply_amount), new Decimal(0));
    const totalTax    = items.reduce((s, i) => s.plus(i.tax_amount),    new Decimal(0));
    const totalNet    = items.reduce((s, i) => s.plus(i.net_payment),   new Decimal(0));

    return {
      period: {
        id:           period.id,
        period_start: period.period_start,
        period_end:   period.period_end,
      },
      summary: {
        worker_count:  items.length,
        total_supply:  totalSupply,
        total_tax:     totalTax,
        total_net:     totalNet,
      },
      items,
    };
  }

  // ============================================================
  // 급여 계산 실행 → payroll_items 저장
  // ============================================================

  async generate(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status !== 'DRAFT') {
      throw new BadRequestException('DRAFT 상태의 급여 기간만 계산할 수 있습니다.');
    }

    const items = await this.calculate(tenantId, period.period_start, period.period_end);
    if (items.length === 0) throw new BadRequestException('해당 기간에 출근 기록이 없습니다.');

    const totalSupply = items.reduce((s, i) => s.plus(i.supply_amount), new Decimal(0));
    const totalTax    = items.reduce((s, i) => s.plus(i.tax_amount),    new Decimal(0));
    const totalNet    = items.reduce((s, i) => s.plus(i.net_payment),   new Decimal(0));

    await this.prisma.$transaction([
      // 기존 항목 삭제 후 재생성 (재계산 가능)
      this.prisma.payrollItem.deleteMany({ where: { payroll_period_id: periodId } }),
      ...items.map((item) =>
        this.prisma.payrollItem.create({
          data: {
            tenant_id:         tenantId,
            payroll_period_id: periodId,
            worker_id:         item.worker_id,
            weight_sum:        item.weight_sum,
            daily_wage:        item.daily_wage,
            supply_amount:     item.supply_amount,
            tax_rate:          item.tax_rate,
            tax_amount:        item.tax_amount,
            net_payment:       item.net_payment,
            weight_detail:     item.weight_detail,
          },
        }),
      ),
      this.prisma.payrollPeriod.update({
        where: { id: periodId },
        data: {
          status:       'CALCULATED',
          total_supply: totalSupply,
          total_tax:    totalTax,
          total_net:    totalNet,
        },
      }),
    ]);

    return { generated: items.length, total_net: totalNet };
  }

  // ============================================================
  // 급여 확정 — 이후 수정 불가
  // ============================================================

  // ============================================================
  // 급여 기간 삭제 (DRAFT / CALCULATED만 가능)
  // ============================================================

  async deletePeriod(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status === 'CONFIRMED') {
      throw new BadRequestException('확정된 급여 기간은 삭제할 수 없습니다.');
    }
    await this.prisma.payrollItem.deleteMany({ where: { payroll_period_id: periodId } });
    return this.prisma.payrollPeriod.delete({ where: { id: periodId } });
  }

  // ============================================================
  // 급여 항목 일당 수정 (확정 전에만)
  // ============================================================

  async updateItem(tenantId: string, periodId: string, itemId: string, dailyWage: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status === 'CONFIRMED') {
      throw new BadRequestException('확정된 급여는 수정할 수 없습니다.');
    }
    const item = await this.prisma.payrollItem.findFirst({
      where: { id: itemId, payroll_period_id: periodId, tenant_id: tenantId },
    });
    if (!item) throw new NotFoundException('급여 항목을 찾을 수 없습니다.');

    const newWage      = new Decimal(dailyWage);
    const weightSum    = new Decimal(item.weight_sum);
    const supplyAmount = weightSum.times(newWage);
    const taxAmount    = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
    const netPayment   = supplyAmount.minus(taxAmount);

    await this.prisma.payrollItem.update({
      where: { id: itemId },
      data: { daily_wage: newWage, supply_amount: supplyAmount, tax_amount: taxAmount, net_payment: netPayment },
    });

    // 기간 합계 재계산
    const allItems = await this.prisma.payrollItem.findMany({ where: { payroll_period_id: periodId } });
    const totalSupply = allItems.reduce((s, i) => s.plus(new Decimal(i.supply_amount)), new Decimal(0));
    const totalTax    = allItems.reduce((s, i) => s.plus(new Decimal(i.tax_amount)),    new Decimal(0));
    const totalNet    = allItems.reduce((s, i) => s.plus(new Decimal(i.net_payment)),   new Decimal(0));

    return this.prisma.payrollPeriod.update({
      where: { id: periodId },
      data: { total_supply: totalSupply, total_tax: totalTax, total_net: totalNet },
    });
  }

  async confirm(tenantId: string, periodId: string, userId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
      include: { _count: { select: { payroll_items: true } } },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status === 'CONFIRMED') throw new ConflictException('이미 확정된 급여입니다.');
    if (period.status === 'DRAFT') throw new BadRequestException('먼저 급여를 계산해주세요.');
    if (period._count.payroll_items === 0) {
      throw new BadRequestException('먼저 급여를 계산해주세요.');
    }

    return this.prisma.payrollPeriod.update({
      where: { id: periodId },
      data: {
        status:       'CONFIRMED',
        confirmed_by: userId,
        confirmed_at: new Date(),
      },
    });
  }
}
