import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { MaterialsService } from './materials.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard)
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  // ---- 공급업체 ----

  @Get('suppliers')
  getSuppliers(@CurrentUser() user: JwtPayload) {
    return this.materialsService.getSuppliers(user.tenant_id);
  }

  @Post('suppliers')
  createSupplier(@CurrentUser() user: JwtPayload, @Body() dto: CreateSupplierDto) {
    return this.materialsService.createSupplier(user.tenant_id, dto);
  }

  @Patch('suppliers/:id')
  updateSupplier(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: Partial<CreateSupplierDto>,
  ) {
    return this.materialsService.updateSupplier(user.tenant_id, id, dto);
  }

  @Delete('suppliers/:id')
  deleteSupplier(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.materialsService.deleteSupplier(user.tenant_id, id);
  }

  // ---- 자재비 기록 ----

  @Get('materials')
  getMaterials(
    @CurrentUser() user: JwtPayload,
    @Query('site_id')     siteId?: string,
    @Query('from')        from?: string,
    @Query('to')          to?: string,
    @Query('supplier_id') supplierId?: string,
  ) {
    return this.materialsService.getMaterials(user.tenant_id, siteId, from, to, supplierId);
  }

  @Get('materials/summary')
  getSummary(@CurrentUser() user: JwtPayload, @Query('site_id') siteId: string) {
    return this.materialsService.getSummary(user.tenant_id, siteId);
  }

  @Post('materials')
  createMaterial(@CurrentUser() user: JwtPayload, @Body() dto: CreateMaterialDto) {
    return this.materialsService.createMaterial(user.tenant_id, user.sub, dto);
  }

  @Patch('materials/:id')
  updateMaterial(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateMaterialDto,
  ) {
    return this.materialsService.updateMaterial(user.tenant_id, id, dto);
  }

  @Delete('materials/:id')
  deleteMaterial(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.materialsService.deleteMaterial(user.tenant_id, id);
  }
}
