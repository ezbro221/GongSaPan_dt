import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { CreatePeriodDto } from './dto/create-period.dto';
import { ReopenPeriodDto } from './dto/reopen-period.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller('payroll')
@UseGuards(JwtAuthGuard)
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get('periods')
  findAll(@CurrentUser() user: JwtPayload) {
    return this.payrollService.findAll(user.tenant_id);
  }

  @Get('periods/:id')
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.findOne(user.tenant_id, id);
  }

  @Post('periods')
  createPeriod(@CurrentUser() user: JwtPayload, @Body() dto: CreatePeriodDto) {
    return this.payrollService.createPeriod(user.tenant_id, dto);
  }

  @Post('periods/:id/preview')
  preview(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.preview(user.tenant_id, id);
  }

  @Post('periods/:id/generate')
  generate(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.generate(user.tenant_id, id);
  }

  @Post('periods/:id/confirm')
  confirm(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.confirm(user.tenant_id, id, user.sub);
  }

  // 확정된 급여 기간 재오픈 — 수정 또는 재계산 후 재확정 가능
  @Post('periods/:id/reopen')
  reopen(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ReopenPeriodDto,
  ) {
    return this.payrollService.reopen(user.tenant_id, id, user.sub, dto);
  }

  @Delete('periods/:id')
  deletePeriod(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.deletePeriod(user.tenant_id, id);
  }

  @Patch('periods/:id/items/:itemId')
  updateItem(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body('daily_wage') dailyWage: string,
  ) {
    return this.payrollService.updateItem(user.tenant_id, id, itemId, dailyWage);
  }

  // 수동 수정을 자동 계산 값으로 초기화
  @Delete('periods/:id/items/:itemId/override')
  @HttpCode(200)
  resetItem(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.payrollService.resetItem(user.tenant_id, id, itemId);
  }
}
