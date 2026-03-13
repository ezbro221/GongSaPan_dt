import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { AssignWorkerDto } from './dto/assign-worker.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { UpsertNoteDto } from './dto/upsert-note.dto';

@Injectable()
export class SitesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, status?: string) {
    return this.prisma.site.findMany({
      where: {
        tenant_id: tenantId,
        is_deleted: false,
        ...(status && { status: status as any }),
      },
      include: {
        _count: { select: { site_workers: { where: { is_active: true } } } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findOne(tenantId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({
      where: { id: siteId, tenant_id: tenantId, is_deleted: false },
      include: {
        creator: { select: { id: true, name: true } },
        _count: { select: { site_workers: { where: { is_active: true } } } },
        site_workers: {
          where: { is_active: true },
          include: {
            worker: {
              select: { id: true, name: true, phone: true, trade_type: true, daily_wage: true },
            },
          },
          orderBy: { assigned_date: 'desc' },
        },
      },
    });
    if (!site) throw new NotFoundException('현장을 찾을 수 없습니다.');
    return site;
  }

  async create(tenantId: string, userId: string, dto: CreateSiteDto) {
    return this.prisma.site.create({
      data: {
        tenant_id:       tenantId,
        created_by:      userId,
        name:            dto.name,
        address:         dto.address,
        start_date:      dto.start_date      ? new Date(dto.start_date) : undefined,
        end_date:        dto.end_date        ? new Date(dto.end_date)   : undefined,
        contract_amount: dto.contract_amount ?? undefined,
        ...(dto.status && { status: dto.status as any }),
      },
    });
  }

  async update(tenantId: string, siteId: string, dto: UpdateSiteDto) {
    await this.findOne(tenantId, siteId);
    return this.prisma.site.update({
      where: { id: siteId },
      data: {
        ...(dto.name            !== undefined && { name: dto.name }),
        ...(dto.address         !== undefined && { address: dto.address }),
        ...(dto.start_date      !== undefined && { start_date: dto.start_date ? new Date(dto.start_date) : null }),
        ...(dto.end_date        !== undefined && { end_date: dto.end_date ? new Date(dto.end_date) : null }),
        ...(dto.status          !== undefined && { status: dto.status }),
        ...(dto.contract_amount !== undefined && { contract_amount: dto.contract_amount }),
      },
    });
  }

  async remove(tenantId: string, siteId: string) {
    await this.findOne(tenantId, siteId);
    return this.prisma.site.update({
      where: { id: siteId },
      data: { is_deleted: true },
    });
  }

  // 현장 작업자 목록
  async getWorkers(tenantId: string, siteId: string) {
    await this.findOne(tenantId, siteId);
    return this.prisma.siteWorker.findMany({
      where: { site_id: siteId, tenant_id: tenantId, is_active: true },
      include: {
        worker: {
          select: {
            id: true, name: true, phone: true,
            trade_type: true, daily_wage: true,
          },
        },
      },
      orderBy: { assigned_date: 'desc' },
    });
  }

  // 작업자 배정
  async assignWorker(tenantId: string, siteId: string, dto: AssignWorkerDto) {
    await this.findOne(tenantId, siteId);

    // 작업자가 이 테넌트 소속인지 확인
    const worker = await this.prisma.worker.findFirst({
      where: { id: dto.worker_id, tenant_id: tenantId, is_active: true },
    });
    if (!worker) throw new NotFoundException('작업자를 찾을 수 없습니다.');

    // 이미 활성 배정이 있으면 충돌
    const existing = await this.prisma.siteWorker.findFirst({
      where: { site_id: siteId, worker_id: dto.worker_id, is_active: true },
    });
    if (existing) throw new ConflictException('이미 배정된 작업자입니다.');

    return this.prisma.siteWorker.create({
      data: {
        tenant_id:           tenantId,
        site_id:             siteId,
        worker_id:           dto.worker_id,
        assigned_date:       dto.assigned_date ? new Date(dto.assigned_date) : new Date(),
        daily_wage_override: dto.daily_wage_override ? dto.daily_wage_override : undefined,
      },
      include: {
        worker: { select: { id: true, name: true, trade_type: true } },
      },
    });
  }

  // 배정 해제
  async removeWorker(tenantId: string, siteId: string, workerId: string) {
    await this.findOne(tenantId, siteId);
    const assignment = await this.prisma.siteWorker.findFirst({
      where: { site_id: siteId, worker_id: workerId, tenant_id: tenantId, is_active: true },
    });
    if (!assignment) throw new NotFoundException('배정 정보를 찾을 수 없습니다.');

    return this.prisma.siteWorker.update({
      where: { id: assignment.id },
      data: { is_active: false },
    });
  }

  // ─── 원가 분석 ──────────────────────────────────────────

  async getCostSummary(tenantId: string, siteId: string) {
    await this.findOne(tenantId, siteId);

    const [siteWorkers, attendance, materials, expenses] = await Promise.all([
      this.prisma.siteWorker.findMany({
        where: { site_id: siteId, tenant_id: tenantId, is_active: true },
        select: { worker_id: true, daily_wage_override: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { site_id: siteId, tenant_id: tenantId },
        include: { worker: { select: { daily_wage: true } } },
      }),
      this.prisma.materialEntry.findMany({
        where: { site_id: siteId, tenant_id: tenantId },
        select: { entry_date: true, total_amount: true },
      }),
      this.prisma.siteExpense.findMany({
        where: { site_id: siteId, tenant_id: tenantId },
        select: { expense_date: true, amount: true },
      }),
    ]);

    const overrideMap: Record<string, number | null> = {};
    for (const sw of siteWorkers) {
      overrideMap[sw.worker_id] = sw.daily_wage_override ? Number(sw.daily_wage_override) : null;
    }

    const monthly: Record<string, { month: string; labor: number; material: number; other: number }> = {};
    const getMonth = (date: Date) => new Date(date).toISOString().slice(0, 7);

    for (const rec of attendance) {
      const month = getMonth(rec.work_date);
      if (!monthly[month]) monthly[month] = { month, labor: 0, material: 0, other: 0 };
      const wage = overrideMap[rec.worker_id] ?? Number(rec.worker.daily_wage);
      monthly[month].labor += Number(rec.weight) * wage;
    }

    for (const m of materials) {
      const month = getMonth(m.entry_date);
      if (!monthly[month]) monthly[month] = { month, labor: 0, material: 0, other: 0 };
      monthly[month].material += Number(m.total_amount);
    }

    for (const e of expenses) {
      const month = getMonth(e.expense_date);
      if (!monthly[month]) monthly[month] = { month, labor: 0, material: 0, other: 0 };
      monthly[month].other += Number(e.amount);
    }

    const monthlyData = Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month));
    const totals = monthlyData.reduce(
      (acc, m) => ({ labor: acc.labor + m.labor, material: acc.material + m.material, other: acc.other + m.other }),
      { labor: 0, material: 0, other: 0 },
    );

    return { monthly: monthlyData, totals };
  }

  // ─── 기타비용 CRUD ──────────────────────────────────────

  async getExpenses(tenantId: string, siteId: string) {
    await this.findOne(tenantId, siteId);
    return this.prisma.siteExpense.findMany({
      where: { site_id: siteId, tenant_id: tenantId },
      orderBy: { expense_date: 'desc' },
    });
  }

  async createExpense(tenantId: string, siteId: string, dto: CreateExpenseDto) {
    await this.findOne(tenantId, siteId);
    return this.prisma.siteExpense.create({
      data: {
        tenant_id: tenantId,
        site_id: siteId,
        label: dto.label,
        amount: dto.amount,
        expense_date: new Date(dto.expense_date),
        note: dto.note,
      },
    });
  }

  async updateExpense(tenantId: string, siteId: string, expenseId: string, dto: UpdateExpenseDto) {
    const expense = await this.prisma.siteExpense.findFirst({
      where: { id: expenseId, site_id: siteId, tenant_id: tenantId },
    });
    if (!expense) throw new NotFoundException('기타비용을 찾을 수 없습니다.');
    return this.prisma.siteExpense.update({
      where: { id: expenseId },
      data: {
        ...(dto.label && { label: dto.label }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.expense_date && { expense_date: new Date(dto.expense_date) }),
        ...(dto.note !== undefined && { note: dto.note }),
      },
    });
  }

  async deleteExpense(tenantId: string, siteId: string, expenseId: string) {
    const expense = await this.prisma.siteExpense.findFirst({
      where: { id: expenseId, site_id: siteId, tenant_id: tenantId },
    });
    if (!expense) throw new NotFoundException('기타비용을 찾을 수 없습니다.');
    return this.prisma.siteExpense.delete({ where: { id: expenseId } });
  }

  // ─── 일별 메모 ──────────────────────────────────────────

  async getNotes(tenantId: string, siteId: string, year: number, month: number) {
    await this.findOne(tenantId, siteId);
    const start = new Date(year, month - 1, 1);
    const end   = new Date(year, month, 0);
    return this.prisma.siteDayNote.findMany({
      where: { site_id: siteId, tenant_id: tenantId, note_date: { gte: start, lte: end } },
      orderBy: { note_date: 'asc' },
    });
  }

  async upsertNote(tenantId: string, siteId: string, date: string, dto: UpsertNoteDto) {
    await this.findOne(tenantId, siteId);
    const noteDate = new Date(date);
    return this.prisma.siteDayNote.upsert({
      where: { tenant_id_site_id_note_date: { tenant_id: tenantId, site_id: siteId, note_date: noteDate } },
      update: { content: dto.content },
      create: { tenant_id: tenantId, site_id: siteId, note_date: noteDate, content: dto.content },
    });
  }

  async deleteNote(tenantId: string, siteId: string, date: string) {
    const noteDate = new Date(date);
    const note = await this.prisma.siteDayNote.findFirst({
      where: { site_id: siteId, tenant_id: tenantId, note_date: noteDate },
    });
    if (!note) throw new NotFoundException('메모를 찾을 수 없습니다.');
    return this.prisma.siteDayNote.delete({ where: { id: note.id } });
  }
}
