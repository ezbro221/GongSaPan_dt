import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { WorkersService } from './workers.service';
import { CreateWorkerDto } from './dto/create-worker.dto';
import { UpdateWorkerDto } from './dto/update-worker.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller('workers')
@UseGuards(JwtAuthGuard)
export class WorkersController {
  constructor(private readonly workersService: WorkersService) {}

  @Get()
  findAll(@CurrentUser() user: JwtPayload, @Query('trade_type') tradeType?: string) {
    return this.workersService.findAll(user.tenant_id, tradeType);
  }

  @Get('trade-types')
  getTradeTypes(@CurrentUser() user: JwtPayload) {
    return this.workersService.getTradeTypes(user.tenant_id);
  }

  @Get(':id')
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workersService.findOne(user.tenant_id, id);
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateWorkerDto) {
    return this.workersService.create(user.tenant_id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateWorkerDto) {
    return this.workersService.update(user.tenant_id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workersService.remove(user.tenant_id, id);
  }

  @Get(':id/sites')
  getSites(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workersService.getSites(user.tenant_id, id);
  }
}
