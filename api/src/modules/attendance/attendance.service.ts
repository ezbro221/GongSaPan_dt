import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRuleDto } from './dto/create-rule.dto';
import { UpdateRuleDto } from './dto/update-rule.dto';
import { BulkAttendanceDto } from './dto/bulk-attendance.dto';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 출근 코드 규칙
  // ============================================================

  async getRules(tenantId: string) {
    return this.prisma.attendanceCodeRule.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { weight: 'asc' },
    });
  }

  async createRule(tenantId: string, dto: CreateRuleDto) {
    const existing = await this.prisma.attendanceCodeRule.findUnique({
      where: { tenant_id_code: { tenant_id: tenantId, code: dto.code } },
    });
    if (existing) throw new ConflictException(`코드 '${dto.code}'가 이미 존재합니다.`);

    return this.prisma.attendanceCodeRule.create({
      data: {
        tenant_id:   tenantId,
        code:        dto.code,
        label:       dto.label,
        weight:      dto.weight,
        description: dto.description,
      },
    });
  }

  async updateRule(tenantId: string, ruleId: string, dto: UpdateRuleDto) {
    const rule = await this.prisma.attendanceCodeRule.findFirst({
      where: { id: ruleId, tenant_id: tenantId },
    });
    if (!rule) throw new NotFoundException('코드 규칙을 찾을 수 없습니다.');

    return this.prisma.attendanceCodeRule.update({
      where: { id: ruleId },
      data: {
        ...(dto.label       !== undefined && { label: dto.label }),
        ...(dto.weight      !== undefined && { weight: dto.weight }),
        ...(dto.description !== undefined && { description: dto.description }),
      },
    });
  }

  async removeRule(tenantId: string, ruleId: string) {
    const rule = await this.prisma.attendanceCodeRule.findFirst({
      where: { id: ruleId, tenant_id: tenantId },
    });
    if (!rule) throw new NotFoundException('코드 규칙을 찾을 수 없습니다.');

    return this.prisma.attendanceCodeRule.update({
      where: { id: ruleId },
      data: { is_active: false },
    });
  }

  // ============================================================
  // 출근 기록
  // ============================================================

  async getRecords(
    tenantId: string,
    siteId?: string,
    workerId?: string,
    from?: string,
    to?: string,
  ) {
    return this.prisma.attendanceRecord.findMany({
      where: {
        tenant_id: tenantId,
        ...(siteId   && { site_id: siteId }),
        ...(workerId && { worker_id: workerId }),
        ...(from || to
          ? {
              work_date: {
                ...(from && { gte: new Date(from) }),
                ...(to   && { lte: new Date(to) }),
              },
            }
          : {}),
      },
      include: {
        worker: { select: { id: true, name: true, trade_type: true } },
        site:   { select: { id: true, name: true } },
      },
      orderBy: [{ work_date: 'desc' }, { worker: { name: 'asc' } }],
    });
  }

  // 일괄 출근 기록 입력 — 핵심 기능
  async bulkCreate(tenantId: string, userId: string, dto: BulkAttendanceDto) {
    // 1. 현장 소유권 확인
    const site = await this.prisma.site.findFirst({
      where: { id: dto.site_id, tenant_id: tenantId },
    });
    if (!site) throw new NotFoundException('현장을 찾을 수 없습니다.');

    // 2. 코드 → 가중치 맵 조회 (스냅샷용)
    const rules = await this.prisma.attendanceCodeRule.findMany({
      where: { tenant_id: tenantId, is_active: true },
    });
    const weightMap = new Map(rules.map((r) => [r.code, r.weight]));

    // 3. 요청된 코드가 모두 유효한지 확인
    const invalidCodes = dto.records
      .map((r) => r.attendance_code)
      .filter((code) => !weightMap.has(code));
    if (invalidCodes.length > 0) {
      throw new BadRequestException(`유효하지 않은 출근 코드: ${invalidCodes.join(', ')}`);
    }

    // 4. 작업자들이 이 테넌트 소속인지 확인
    const workerIds = [...new Set(dto.records.map((r) => r.worker_id))];
    const workers = await this.prisma.worker.findMany({
      where: { id: { in: workerIds }, tenant_id: tenantId, is_active: true },
    });
    if (workers.length !== workerIds.length) {
      throw new NotFoundException('일부 작업자를 찾을 수 없습니다.');
    }

    // 5. upsert — 같은 날 같은 현장+작업자 중복 시 업데이트
    const workDate = new Date(dto.work_date);
    const results = await this.prisma.$transaction(
      dto.records.map((record) => {
        const weight = weightMap.get(record.attendance_code)!;
        return this.prisma.attendanceRecord.upsert({
          where: {
            site_id_worker_id_work_date: {
              site_id:   dto.site_id,
              worker_id: record.worker_id,
              work_date: workDate,
            },
          },
          update: {
            attendance_code: record.attendance_code,
            weight:          weight,
            note:            record.note,
            recorded_by:     userId,
          },
          create: {
            tenant_id:       tenantId,
            site_id:         dto.site_id,
            worker_id:       record.worker_id,
            work_date:       workDate,
            attendance_code: record.attendance_code,
            weight:          weight,       // ← 스냅샷 저장
            note:            record.note,
            recorded_by:     userId,
          },
        });
      }),
    );

    return { saved: results.length, work_date: dto.work_date };
  }

  async updateRecord(tenantId: string, recordId: string, weight: string) {
    const record = await this.prisma.attendanceRecord.findFirst({
      where: { id: recordId, tenant_id: tenantId },
    });
    if (!record) throw new NotFoundException('출근 기록을 찾을 수 없습니다.');
    return this.prisma.attendanceRecord.update({
      where: { id: recordId },
      data: { weight },
      include: {
        worker: { select: { id: true, name: true } },
        site:   { select: { id: true, name: true } },
      },
    });
  }

  async deleteRecord(tenantId: string, recordId: string) {
    const record = await this.prisma.attendanceRecord.findFirst({
      where: { id: recordId, tenant_id: tenantId },
    });
    if (!record) throw new NotFoundException('출근 기록을 찾을 수 없습니다.');
    return this.prisma.attendanceRecord.deleteMany({ where: { id: recordId, tenant_id: tenantId } });
  }

  // 현장 최근 출근 작업자 목록 (드롭다운 제안용)
  async getRecentSiteWorkers(tenantId: string, siteId: string) {
    const records = await this.prisma.attendanceRecord.findMany({
      where: { tenant_id: tenantId, site_id: siteId },
      select: {
        worker_id: true,
        worker: { select: { id: true, name: true, trade_type: true, daily_wage: true } },
      },
      orderBy: { work_date: 'desc' },
      distinct: ['worker_id'],
    });
    return records.map((r) => r.worker);
  }

  // 날짜별 현장 출근 현황 요약
  async getDailySummary(tenantId: string, siteId: string, date: string) {
    const site = await this.prisma.site.findFirst({
      where: { id: siteId, tenant_id: tenantId },
    });
    if (!site) throw new NotFoundException('현장을 찾을 수 없습니다.');

    return this.prisma.attendanceRecord.findMany({
      where: { tenant_id: tenantId, site_id: siteId, work_date: new Date(date) },
      include: {
        worker: { select: { id: true, name: true, trade_type: true, daily_wage: true } },
      },
      orderBy: { worker: { name: 'asc' } },
    });
  }
}
