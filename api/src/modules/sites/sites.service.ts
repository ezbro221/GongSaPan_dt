import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { AssignWorkerDto } from './dto/assign-worker.dto';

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
        ...(dto.name             && { name: dto.name }),
        ...(dto.address    !== undefined && { address: dto.address }),
        ...(dto.start_date       && { start_date: new Date(dto.start_date) }),
        ...(dto.end_date         && { end_date: new Date(dto.end_date) }),
        ...(dto.status           && { status: dto.status }),
        ...(dto.contract_amount  !== undefined && { contract_amount: dto.contract_amount }),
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
}
