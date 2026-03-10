import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { SitesService } from './sites.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { AssignWorkerDto } from './dto/assign-worker.dto';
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
}
