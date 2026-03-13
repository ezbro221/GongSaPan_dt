import { Injectable } from '@nestjs/common';
import { SitesCoreService } from './sites-core.service';
import { SiteCostService } from './site-cost.service';
import { SiteExpensesService } from './site-expenses.service';
import { SiteNotesService } from './site-notes.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { AssignWorkerDto } from './dto/assign-worker.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { UpsertNoteDto } from './dto/upsert-note.dto';

/**
 * 컨트롤러용 파사드. 실제 로직은 4개의 전문 서비스에 위임한다.
 *   - SitesCoreService   : CRUD + 작업자 배정
 *   - SiteCostService    : 원가 분석
 *   - SiteExpensesService: 기타비용 CRUD
 *   - SiteNotesService   : 일별 메모
 */
@Injectable()
export class SitesService {
  constructor(
    private readonly core: SitesCoreService,
    private readonly cost: SiteCostService,
    private readonly expensesSvc: SiteExpensesService,
    private readonly notesSvc: SiteNotesService,
  ) {}

  findAll(tenantId: string, status?: string) { return this.core.findAll(tenantId, status); }
  findOne(tenantId: string, siteId: string)  { return this.core.findOne(tenantId, siteId); }
  create(tenantId: string, userId: string, dto: CreateSiteDto) { return this.core.create(tenantId, userId, dto); }
  update(tenantId: string, siteId: string, dto: UpdateSiteDto) { return this.core.update(tenantId, siteId, dto); }
  remove(tenantId: string, siteId: string)   { return this.core.remove(tenantId, siteId); }

  getWorkers(tenantId: string, siteId: string)                           { return this.core.getWorkers(tenantId, siteId); }
  assignWorker(tenantId: string, siteId: string, dto: AssignWorkerDto)   { return this.core.assignWorker(tenantId, siteId, dto); }
  removeWorker(tenantId: string, siteId: string, workerId: string)       { return this.core.removeWorker(tenantId, siteId, workerId); }

  getCostSummary(tenantId: string, siteId: string)                       { return this.cost.getCostSummary(tenantId, siteId); }

  getExpenses(tenantId: string, siteId: string)                          { return this.expensesSvc.getExpenses(tenantId, siteId); }
  createExpense(tenantId: string, siteId: string, dto: CreateExpenseDto) { return this.expensesSvc.createExpense(tenantId, siteId, dto); }
  updateExpense(tenantId: string, siteId: string, expenseId: string, dto: UpdateExpenseDto) {
    return this.expensesSvc.updateExpense(tenantId, siteId, expenseId, dto);
  }
  deleteExpense(tenantId: string, siteId: string, expenseId: string)     { return this.expensesSvc.deleteExpense(tenantId, siteId, expenseId); }

  getNotes(tenantId: string, siteId: string, year: number, month: number) { return this.notesSvc.getNotes(tenantId, siteId, year, month); }
  upsertNote(tenantId: string, siteId: string, date: string, dto: UpsertNoteDto) { return this.notesSvc.upsertNote(tenantId, siteId, date, dto); }
  deleteNote(tenantId: string, siteId: string, date: string)             { return this.notesSvc.deleteNote(tenantId, siteId, date); }
}
