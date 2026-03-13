import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SitesCoreService } from './sites-core.service';
import { UpsertNoteDto } from './dto/upsert-note.dto';

@Injectable()
export class SiteNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly core: SitesCoreService,
  ) {}

  async getNotes(tenantId: string, siteId: string, year: number, month: number) {
    await this.core.findOne(tenantId, siteId);
    const start = new Date(year, month - 1, 1);
    const end   = new Date(year, month, 0);
    return this.prisma.siteDayNote.findMany({
      where: { site_id: siteId, tenant_id: tenantId, note_date: { gte: start, lte: end } },
      orderBy: { note_date: 'asc' },
    });
  }

  async upsertNote(tenantId: string, siteId: string, date: string, dto: UpsertNoteDto) {
    await this.core.findOne(tenantId, siteId);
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
