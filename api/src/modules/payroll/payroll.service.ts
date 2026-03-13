import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePeriodDto } from './dto/create-period.dto';
import { ReopenPeriodDto } from './dto/reopen-period.dto';

// ─── 타입 ────────────────────────────────────────────────────────────────────

/**
 * weight_detail 에 날짜별로 저장되는 데이터 구조.
 * - wage_source: 'site_override' = SiteWorker.daily_wage_override 사용
 *                'worker_default' = Worker.daily_wage 사용
 */
export interface DayDetail {
  weight:      number;
  site_id:     string;
  wage:        number;
  wage_source: 'site_override' | 'worker_default';
}

export interface PayrollItemCalc {
  worker_id:     string;
  worker_name:   string | undefined;
  trade_type:    string | null | undefined;
  weight_sum:    Decimal;
  daily_wage:    Decimal;   // 작업자 기본 일당 (참고용)
  supply_amount: Decimal;   // Σ(일별 가중치 × 일별 유효 일당)
  tax_rate:      Decimal;
  tax_amount:    Decimal;
  net_payment:   Decimal;
  weight_detail: Record<string, DayDetail>;
}

// ─── 서비스 ──────────────────────────────────────────────────────────────────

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
            worker: { select: { id: true, name: true, trade_type: true, bank_name: true, bank_account: true } },
          },
          orderBy: { worker: { name: 'asc' } },
        },
        confirmation_logs: {
          include: {
            performer: { select: { id: true, name: true } },
          },
          orderBy: { created_at: 'desc' },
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
  //
  // [일당 결정 규칙]
  // 1. 하루에 작업자가 여러 현장에 출근한 경우, 가장 높은 weight 기록 1개만 반영
  //    (동점 시: record.id asc 기준으로 먼저 등록된 것 선택 — 안정적 정렬)
  // 2. 선택된 기록의 site_id → SiteWorker.daily_wage_override 조회
  //    - override 있으면 → 해당 현장 일당 적용 (wage_source: 'site_override')
  //    - override 없으면 → Worker.daily_wage 기본값 적용 (wage_source: 'worker_default')
  // 3. supply_amount = Σ(일별 가중치 × 일별 유효 일당)  [단일 일당 곱셈 아님]
  // ============================================================

  private async calculate(tenantId: string, start: Date, end: Date): Promise<PayrollItemCalc[]> {
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        tenant_id: tenantId,
        work_date: { gte: start, lte: end },
      },
      select: { id: true, worker_id: true, site_id: true, work_date: true, weight: true },
      orderBy: { id: 'asc' },
    });

    if (records.length === 0) return [];

    const dayMap = new Map<string, { weight: Decimal; siteId: string }>();
    for (const r of records) {
      const dateKey = r.work_date.toISOString().slice(0, 10);
      const key     = `${r.worker_id}|${dateKey}`;
      const current = dayMap.get(key);
      if (!current || new Decimal(r.weight).gt(current.weight)) {
        dayMap.set(key, { weight: new Decimal(r.weight), siteId: r.site_id });
      }
    }

    const workerIdSet   = new Set<string>();
    const seenPairs     = new Set<string>();
    const workerSitePairs: Array<{ worker_id: string; site_id: string }> = [];

    for (const [key, { siteId }] of dayMap) {
      const [workerId] = key.split('|');
      workerIdSet.add(workerId);
      const pairKey = `${workerId}|${siteId}`;
      if (!seenPairs.has(pairKey)) {
        seenPairs.add(pairKey);
        workerSitePairs.push({ worker_id: workerId, site_id: siteId });
      }
    }

    const workerIds = [...workerIdSet];

    const workers = await this.prisma.worker.findMany({
      where: { id: { in: workerIds }, tenant_id: tenantId },
      select: { id: true, name: true, trade_type: true, daily_wage: true },
    });
    const workerMap = new Map(workers.map((w) => [w.id, w]));

    const siteWorkerOverrides = workerSitePairs.length > 0
      ? await this.prisma.siteWorker.findMany({
          where: {
            tenant_id:           tenantId,
            is_active:           true,
            daily_wage_override: { not: null },
            OR:                  workerSitePairs,
          },
          select: { worker_id: true, site_id: true, daily_wage_override: true },
        })
      : [];

    const overrideMap = new Map<string, Decimal>();
    for (const sw of siteWorkerOverrides) {
      if (sw.daily_wage_override) {
        overrideMap.set(`${sw.worker_id}|${sw.site_id}`, new Decimal(sw.daily_wage_override));
      }
    }

    const workerAgg = new Map<string, {
      supplySum: Decimal;
      weightSum: Decimal;
      detail:    Record<string, DayDetail>;
    }>();

    for (const [key, { weight, siteId }] of dayMap) {
      const [workerId, dateKey] = key.split('|');
      const worker = workerMap.get(workerId);
      if (!worker) continue;

      const override      = overrideMap.get(`${workerId}|${siteId}`);
      const effectiveWage = override ?? new Decimal(worker.daily_wage);
      const wageSource    = override ? 'site_override' : 'worker_default';

      if (!workerAgg.has(workerId)) {
        workerAgg.set(workerId, { supplySum: new Decimal(0), weightSum: new Decimal(0), detail: {} });
      }
      const agg = workerAgg.get(workerId)!;
      agg.supplySum       = agg.supplySum.plus(weight.times(effectiveWage));
      agg.weightSum       = agg.weightSum.plus(weight);
      agg.detail[dateKey] = {
        weight:      Number(weight),
        site_id:     siteId,
        wage:        Number(effectiveWage),
        wage_source: wageSource as 'site_override' | 'worker_default',
      };
    }

    const items: PayrollItemCalc[] = [];
    for (const [workerId, agg] of workerAgg) {
      const worker = workerMap.get(workerId);
      if (!worker) continue;

      const supplyAmount = agg.supplySum.toDecimalPlaces(0);
      const taxAmount    = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
      const netPayment   = supplyAmount.minus(taxAmount);

      items.push({
        worker_id:     workerId,
        worker_name:   worker.name,
        trade_type:    worker.trade_type,
        weight_sum:    agg.weightSum,
        daily_wage:    new Decimal(worker.daily_wage),
        supply_amount: supplyAmount,
        tax_rate:      this.TAX_RATE,
        tax_amount:    taxAmount,
        net_payment:   netPayment,
        weight_detail: agg.detail,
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
        worker_count: items.length,
        total_supply: totalSupply,
        total_tax:    totalTax,
        total_net:    totalNet,
      },
      items,
    };
  }

  // ============================================================
  // 급여 계산 실행 → payroll_items 저장
  //
  // DRAFT 초기 계산, CALCULATED 상태에서 재계산(재오픈 후) 모두 허용
  // ============================================================

  async generate(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status === 'CONFIRMED') {
      throw new BadRequestException('확정된 급여 기간은 재계산할 수 없습니다. 먼저 재오픈하세요.');
    }

    const items = await this.calculate(tenantId, period.period_start, period.period_end);
    if (items.length === 0) throw new BadRequestException('해당 기간에 출근 기록이 없습니다.');

    const totalSupply = items.reduce((s, i) => s.plus(i.supply_amount), new Decimal(0));
    const totalTax    = items.reduce((s, i) => s.plus(i.tax_amount),    new Decimal(0));
    const totalNet    = items.reduce((s, i) => s.plus(i.net_payment),   new Decimal(0));

    await this.prisma.$transaction([
      this.prisma.payrollItem.deleteMany({ where: { payroll_period_id: periodId } }),
      ...items.map((item) =>
        this.prisma.payrollItem.create({
          data: {
            tenant_id:          tenantId,
            payroll_period_id:  periodId,
            worker_id:          item.worker_id,
            weight_sum:         item.weight_sum,
            daily_wage:         item.daily_wage,
            supply_amount:      item.supply_amount,
            tax_rate:           item.tax_rate,
            tax_amount:         item.tax_amount,
            net_payment:        item.net_payment,
            weight_detail:      item.weight_detail as object,
            is_manual_override: false,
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
  // 급여 기간 삭제 (모든 상태 가능)
  // ============================================================

  async deletePeriod(tenantId: string, periodId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    // confirmation_logs → payroll_items → payroll_period 순으로 삭제 (FK 제약 해소)
    await this.prisma.payrollConfirmationLog.deleteMany({ where: { payroll_period_id: periodId, tenant_id: tenantId } });
    await this.prisma.payrollItem.deleteMany({ where: { payroll_period_id: periodId, tenant_id: tenantId } });
    return this.prisma.payrollPeriod.deleteMany({ where: { id: periodId, tenant_id: tenantId } });
  }

  // ============================================================
  // 급여 항목 일당 수동 수정 (확정 전에만)
  //
  // 수동 수정 시: supply_amount = weight_sum × 입력 일당
  // is_manual_override = true 로 마킹 — 자동 계산과 구별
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
    const supplyAmount = weightSum.times(newWage).toDecimalPlaces(0);
    const taxAmount    = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
    const netPayment   = supplyAmount.minus(taxAmount);

    await this.prisma.payrollItem.update({
      where: { id: itemId },
      data: {
        daily_wage:         newWage,
        supply_amount:      supplyAmount,
        tax_amount:         taxAmount,
        net_payment:        netPayment,
        is_manual_override: true,
      },
    });

    return this.recalculatePeriodTotals(periodId);
  }

  // ============================================================
  // 급여 항목 자동 계산으로 초기화
  //
  // weight_detail 에 저장된 (weight, wage) 정보로 재계산
  // is_manual_override = false 로 복원
  // ============================================================

  async resetItem(tenantId: string, periodId: string, itemId: string) {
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

    const detail = item.weight_detail as Record<string, DayDetail> | null;
    if (!detail || Object.keys(detail).length === 0) {
      throw new BadRequestException('저장된 일별 내역이 없어 초기화할 수 없습니다.');
    }

    let supplyAmount = new Decimal(0);
    for (const day of Object.values(detail)) {
      supplyAmount = supplyAmount.plus(new Decimal(day.weight).times(new Decimal(day.wage)));
    }
    supplyAmount = supplyAmount.toDecimalPlaces(0);
    const taxAmount  = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
    const netPayment = supplyAmount.minus(taxAmount);

    await this.prisma.payrollItem.update({
      where: { id: itemId },
      data: {
        supply_amount:      supplyAmount,
        tax_amount:         taxAmount,
        net_payment:        netPayment,
        is_manual_override: false,
      },
    });

    return this.recalculatePeriodTotals(periodId);
  }

  // ============================================================
  // 급여 확정 — 감사 로그 기록 후 CONFIRMED 처리
  // ============================================================

  async confirm(tenantId: string, periodId: string, userId: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
      include: { _count: { select: { payroll_items: true } } },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status === 'CONFIRMED') throw new ConflictException('이미 확정된 급여입니다.');
    if (period.status === 'DRAFT') throw new BadRequestException('먼저 급여를 계산해주세요.');
    if (period._count.payroll_items === 0) throw new BadRequestException('먼저 급여를 계산해주세요.');

    return this.prisma.$transaction(async (tx) => {
      // 확정 감사 로그 기록
      await tx.payrollConfirmationLog.create({
        data: {
          tenant_id:         tenantId,
          payroll_period_id: periodId,
          action:            'CONFIRMED',
          performed_by:      userId,
          snapshot_supply:   period.total_supply,
          snapshot_tax:      period.total_tax,
          snapshot_net:      period.total_net,
        },
      });

      return tx.payrollPeriod.update({
        where: { id: periodId },
        data: {
          status:          'CONFIRMED',
          confirmed_by:    userId,
          confirmed_at:    new Date(),
          confirmed_count: { increment: 1 },
          // 재오픈 필드 초기화 (이전 재오픈 흔적 제거)
          reopened_by:   null,
          reopened_at:   null,
          reopen_reason: null,
        },
      });
    });
  }

  // ============================================================
  // 급여 재오픈 — CONFIRMED → CALCULATED, 감사 로그 기록
  //
  // 재오픈 후 사용자 선택:
  //   A. 현재 항목 유지 → 수동 수정 후 재확정
  //   B. generate() 호출 → 최신 출근 데이터로 재계산 후 재확정
  // ============================================================

  async reopen(tenantId: string, periodId: string, userId: string, dto: ReopenPeriodDto) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, tenant_id: tenantId },
    });
    if (!period) throw new NotFoundException('급여 기간을 찾을 수 없습니다.');
    if (period.status !== 'CONFIRMED') {
      throw new BadRequestException('확정(CONFIRMED) 상태의 급여 기간만 재오픈할 수 있습니다.');
    }

    return this.prisma.$transaction(async (tx) => {
      // 재오픈 감사 로그 기록 (확정 당시 금액 스냅샷 포함)
      await tx.payrollConfirmationLog.create({
        data: {
          tenant_id:         tenantId,
          payroll_period_id: periodId,
          action:            'REOPENED',
          performed_by:      userId,
          reason:            dto.reason,
          snapshot_supply:   period.total_supply,
          snapshot_tax:      period.total_tax,
          snapshot_net:      period.total_net,
        },
      });

      return tx.payrollPeriod.update({
        where: { id: periodId },
        data: {
          status:        'CALCULATED',
          reopened_by:   userId,
          reopened_at:   new Date(),
          reopen_reason: dto.reason,
        },
      });
    });
  }

  // ============================================================
  // 내부 유틸: 기간 합계 재계산
  // ============================================================

  private async recalculatePeriodTotals(periodId: string) {
    const allItems = await this.prisma.payrollItem.findMany({ where: { payroll_period_id: periodId } });
    const totalSupply = allItems.reduce((s, i) => s.plus(new Decimal(i.supply_amount)), new Decimal(0));
    const totalTax    = allItems.reduce((s, i) => s.plus(new Decimal(i.tax_amount)),    new Decimal(0));
    const totalNet    = allItems.reduce((s, i) => s.plus(new Decimal(i.net_payment)),   new Decimal(0));

    return this.prisma.payrollPeriod.update({
      where: { id: periodId },
      data: { total_supply: totalSupply, total_tax: totalTax, total_net: totalNet },
    });
  }
}
