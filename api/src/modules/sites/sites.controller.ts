import {
  Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards,
} from '@nestjs/common';
import { SitesService } from './sites.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { AssignWorkerDto } from './dto/assign-worker.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { UpsertNoteDto } from './dto/upsert-note.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller('sites')
@UseGuards(JwtAuthGuard)
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get()
  findAll(@CurrentUser() user: JwtPayload, @Query('status') status?: string) {
    return this.sitesService.findAll(user.tenant_id, status);
  }

  @Get(':id')
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.sitesService.findOne(user.tenant_id, id);
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateSiteDto) {
    return this.sitesService.create(user.tenant_id, user.sub, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateSiteDto) {
    return this.sitesService.update(user.tenant_id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.sitesService.remove(user.tenant_id, id);
  }

  @Get(':id/workers')
  getWorkers(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.sitesService.getWorkers(user.tenant_id, id);
  }

  @Post(':id/workers')
  assignWorker(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: AssignWorkerDto,
  ) {
    return this.sitesService.assignWorker(user.tenant_id, id, dto);
  }

  @Delete(':id/workers/:workerId')
  removeWorker(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('workerId') workerId: string,
  ) {
    return this.sitesService.removeWorker(user.tenant_id, id, workerId);
  }

  // ─── 원가 분석 ──────────────────────────────────────────

  @Get(':id/cost-summary')
  getCostSummary(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.sitesService.getCostSummary(user.tenant_id, id);
  }

  // ─── 기타비용 CRUD ──────────────────────────────────────

  @Get(':id/expenses')
  getExpenses(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.sitesService.getExpenses(user.tenant_id, id);
  }

  @Post(':id/expenses')
  createExpense(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.sitesService.createExpense(user.tenant_id, id, dto);
  }

  @Patch(':id/expenses/:expenseId')
  updateExpense(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('expenseId') expenseId: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.sitesService.updateExpense(user.tenant_id, id, expenseId, dto);
  }

  @Delete(':id/expenses/:expenseId')
  deleteExpense(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('expenseId') expenseId: string,
  ) {
    return this.sitesService.deleteExpense(user.tenant_id, id, expenseId);
  }

  // ─── 일별 메모 ──────────────────────────────────────────

  @Get(':id/notes')
  getNotes(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    return this.sitesService.getNotes(user.tenant_id, id, Number(year), Number(month));
  }

  @Put(':id/notes/:date')
  upsertNote(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('date') date: string,
    @Body() dto: UpsertNoteDto,
  ) {
    return this.sitesService.upsertNote(user.tenant_id, id, date, dto);
  }

  @Delete(':id/notes/:date')
  deleteNote(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('date') date: string,
  ) {
    return this.sitesService.deleteNote(user.tenant_id, id, date);
  }
}
