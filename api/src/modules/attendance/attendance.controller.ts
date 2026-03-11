import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { CreateRuleDto } from './dto/create-rule.dto';
import { UpdateRuleDto } from './dto/update-rule.dto';
import { BulkAttendanceDto } from './dto/bulk-attendance.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ---- 출근 코드 규칙 ----

  @Get('attendance-rules')
  getRules(@CurrentUser() user: JwtPayload) {
    return this.attendanceService.getRules(user.tenant_id);
  }

  @Post('attendance-rules')
  createRule(@CurrentUser() user: JwtPayload, @Body() dto: CreateRuleDto) {
    return this.attendanceService.createRule(user.tenant_id, dto);
  }

  @Patch('attendance-rules/:id')
  updateRule(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateRuleDto,
  ) {
    return this.attendanceService.updateRule(user.tenant_id, id, dto);
  }

  @Delete('attendance-rules/:id')
  removeRule(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.attendanceService.removeRule(user.tenant_id, id);
  }

  // ---- 출근 기록 ----

  @Get('attendance')
  getRecords(
    @CurrentUser() user: JwtPayload,
    @Query('site_id')   siteId?: string,
    @Query('worker_id') workerId?: string,
    @Query('from')      from?: string,
    @Query('to')        to?: string,
  ) {
    return this.attendanceService.getRecords(user.tenant_id, siteId, workerId, from, to);
  }

  @Post('attendance/bulk')
  bulkCreate(@CurrentUser() user: JwtPayload, @Body() dto: BulkAttendanceDto) {
    return this.attendanceService.bulkCreate(user.tenant_id, user.sub, dto);
  }

  @Patch('attendance/:id')
  updateRecord(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('weight') weight: string,
  ) {
    return this.attendanceService.updateRecord(user.tenant_id, id, weight);
  }

  @Delete('attendance/:id')
  deleteRecord(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.attendanceService.deleteRecord(user.tenant_id, id);
  }

  @Get('attendance/site-recent-workers')
  getRecentSiteWorkers(
    @CurrentUser() user: JwtPayload,
    @Query('site_id') siteId: string,
  ) {
    return this.attendanceService.getRecentSiteWorkers(user.tenant_id, siteId);
  }

  @Get('attendance/daily-summary')
  getDailySummary(
    @CurrentUser() user: JwtPayload,
    @Query('site_id') siteId: string,
    @Query('date')    date: string,
  ) {
    return this.attendanceService.getDailySummary(user.tenant_id, siteId, date);
  }
}
