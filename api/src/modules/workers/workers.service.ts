import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateWorkerDto } from './dto/create-worker.dto';
import { UpdateWorkerDto } from './dto/update-worker.dto';

@Injectable()
export class WorkersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, tradeType?: string) {
    return this.prisma.worker.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(tradeType && { trade_type: tradeType }),
      },
      include: {
        _count: { select: { site_workers: { where: { is_active: true } } } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(tenantId: string, workerId: string) {
    const [worker, attendanceRecords] = await Promise.all([
      this.prisma.worker.findFirst({
        where: { id: workerId, tenant_id: tenantId },
        include: {
          site_workers: {
            where: { is_active: true },
            include: {
              site: { select: { id: true, name: true, status: true } },
            },
          },
        },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { worker_id: workerId, tenant_id: tenantId },
        select: {
          site_id: true,
          site: { select: { id: true, name: true, status: true } },
        },
        distinct: ['site_id'],
      }),
    ]);
    if (!worker) throw new NotFoundException('작업자를 찾을 수 없습니다.');

    // 배정되지 않았지만 출근 기록이 있는 현장 추가
    const assignedSiteIds = new Set(worker.site_workers.map((sw) => sw.site.id));
    const attendance_sites = attendanceRecords
      .map((r) => r.site)
      .filter((site) => !assignedSiteIds.has(site.id));

    return { ...worker, attendance_sites };
  }

  async create(tenantId: string, dto: CreateWorkerDto) {
    return this.prisma.worker.create({
      data: {
        tenant_id:    tenantId,
        name:         dto.name,
        phone:        dto.phone,
        trade_type:   dto.trade_type,
        worker_type:  dto.worker_type ?? 'DAILY',
        daily_wage:   dto.daily_wage,
        bank_name:    dto.bank_name,
        bank_account: dto.bank_account,
      },
    });
  }

  async update(tenantId: string, workerId: string, dto: UpdateWorkerDto) {
    await this.findOne(tenantId, workerId);
    return this.prisma.worker.update({
      where: { id: workerId },
      data: {
        ...(dto.name         !== undefined && { name: dto.name }),
        ...(dto.phone        !== undefined && { phone: dto.phone }),
        ...(dto.trade_type   !== undefined && { trade_type: dto.trade_type }),
        ...(dto.daily_wage   !== undefined && { daily_wage: dto.daily_wage }),
        ...(dto.bank_name    !== undefined && { bank_name: dto.bank_name }),
        ...(dto.bank_account !== undefined && { bank_account: dto.bank_account }),
        ...(dto.worker_type  !== undefined && { worker_type: dto.worker_type }),
      },
    });
  }

  async remove(tenantId: string, workerId: string) {
    await this.findOne(tenantId, workerId);
    return this.prisma.worker.update({
      where: { id: workerId },
      data: { is_active: false },
    });
  }

  // 작업자가 배정된 현장 목록
  async getSites(tenantId: string, workerId: string) {
    await this.findOne(tenantId, workerId);
    return this.prisma.siteWorker.findMany({
      where: { worker_id: workerId, tenant_id: tenantId, is_active: true },
      include: {
        site: { select: { id: true, name: true, status: true, start_date: true, end_date: true } },
      },
      orderBy: { assigned_date: 'desc' },
    });
  }

  // 직종 목록 (필터용)
  async getTradeTypes(tenantId: string) {
    const results = await this.prisma.worker.findMany({
      where: { tenant_id: tenantId, is_active: true, trade_type: { not: null } },
      select: { trade_type: true },
      distinct: ['trade_type'],
      orderBy: { trade_type: 'asc' },
    });
    return results.map((r) => r.trade_type).filter(Boolean);
  }
}
