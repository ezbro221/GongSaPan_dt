import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { CreatePeriodDto } from './dto/create-period.dto';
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
}
