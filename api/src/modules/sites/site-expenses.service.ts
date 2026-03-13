import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SitesCoreService } from './sites-core.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

@Injectable()
export class SiteExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly core: SitesCoreService,
  ) {}

  async getExpenses(tenantId: string, siteId: string) {
    await this.core.findOne(tenantId, siteId);
    return this.prisma.siteExpense.findMany({
      where: { site_id: siteId, tenant_id: tenantId },
      orderBy: { expense_date: 'desc' },
    });
  }

  async createExpense(tenantId: string, siteId: string, dto: CreateExpenseDto) {
    await this.core.findOne(tenantId, siteId);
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
}
