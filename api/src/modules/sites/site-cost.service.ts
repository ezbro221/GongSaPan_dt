import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SitesCoreService } from './sites-core.service';

@Injectable()
export class SiteCostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly core: SitesCoreService,
  ) {}

  async getCostSummary(tenantId: string, siteId: string) {
    await this.core.findOne(tenantId, siteId);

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
}
