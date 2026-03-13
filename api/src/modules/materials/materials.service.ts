import { Injectable, NotFoundException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';

@Injectable()
export class MaterialsService {
  private readonly TAX_RATE = new Decimal('0.10');

  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 공급업체
  // ============================================================

  async getSuppliers(tenantId: string) {
    return this.prisma.supplier.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { name: 'asc' },
    });
  }

  async createSupplier(tenantId: string, dto: CreateSupplierDto) {
    return this.prisma.supplier.create({
      data: {
        tenant_id:       tenantId,
        name:            dto.name,
        contact_name:    dto.contact_name,
        phone:           dto.phone,
        business_number: dto.business_number,
      },
    });
  }

  async updateSupplier(tenantId: string, supplierId: string, dto: Partial<CreateSupplierDto>) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, tenant_id: tenantId },
    });
    if (!supplier) throw new NotFoundException('공급업체를 찾을 수 없습니다.');

    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: { ...dto },
    });
  }

  async deleteSupplier(tenantId: string, supplierId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, tenant_id: tenantId },
    });
    if (!supplier) throw new NotFoundException('공급업체를 찾을 수 없습니다.');
    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: { is_active: false },
    });
  }

  // ============================================================
  // 자재비 기록
  // ============================================================

  async getMaterials(tenantId: string, siteId?: string, from?: string, to?: string, supplierId?: string) {
    return this.prisma.materialEntry.findMany({
      where: {
        tenant_id: tenantId,
        ...(siteId     && { site_id:     siteId }),
        ...(supplierId && { supplier_id: supplierId }),
        ...(from || to
          ? {
              entry_date: {
                ...(from && { gte: new Date(from) }),
                ...(to   && { lte: new Date(to) }),
              },
            }
          : {}),
      },
      include: {
        supplier: { select: { id: true, name: true } },
        site:     { select: { id: true, name: true } },
      },
      orderBy: { entry_date: 'desc' },
    });
  }

  async createMaterial(tenantId: string, userId: string, dto: CreateMaterialDto) {
    // 현장 소유권 확인
    const site = await this.prisma.site.findFirst({
      where: { id: dto.site_id, tenant_id: tenantId },
    });
    if (!site) throw new NotFoundException('현장을 찾을 수 없습니다.');

    const quantity     = new Decimal(dto.quantity);
    const unitPrice    = new Decimal(dto.unit_price);
    const supplyAmount = quantity.times(unitPrice);
    const taxAmount    = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
    const totalAmount  = supplyAmount.plus(taxAmount);

    return this.prisma.materialEntry.create({
      data: {
        tenant_id:     tenantId,
        site_id:       dto.site_id,
        supplier_id:   dto.supplier_id,
        material_name: dto.material_name,
        unit:          dto.unit,
        quantity:      dto.quantity,
        unit_price:    dto.unit_price,
        supply_amount: supplyAmount,
        tax_rate:      this.TAX_RATE,
        tax_amount:    taxAmount,
        total_amount:  totalAmount,
        entry_date:    new Date(dto.entry_date),
        note:          dto.note,
        recorded_by:   userId,
      },
      include: {
        supplier: { select: { id: true, name: true } },
      },
    });
  }

  async updateMaterial(tenantId: string, materialId: string, dto: UpdateMaterialDto) {
    const entry = await this.prisma.materialEntry.findFirst({
      where: { id: materialId, tenant_id: tenantId },
    });
    if (!entry) throw new NotFoundException('자재비 기록을 찾을 수 없습니다.');

    const quantity  = new Decimal(dto.quantity  ?? entry.quantity);
    const unitPrice = new Decimal(dto.unit_price ?? entry.unit_price);
    const supplyAmount = quantity.times(unitPrice);
    const taxAmount    = supplyAmount.times(this.TAX_RATE).toDecimalPlaces(0);
    const totalAmount  = supplyAmount.plus(taxAmount);

    return this.prisma.materialEntry.update({
      where: { id: materialId },
      data: {
        ...(dto.material_name !== undefined && { material_name: dto.material_name }),
        ...(dto.unit          !== undefined && { unit:          dto.unit }),
        ...(dto.entry_date    !== undefined && { entry_date:    new Date(dto.entry_date) }),
        ...(dto.note          !== undefined && { note:          dto.note }),
        quantity:      quantity,
        unit_price:    unitPrice,
        supply_amount: supplyAmount,
        tax_amount:    taxAmount,
        total_amount:  totalAmount,
      },
      include: {
        supplier: { select: { id: true, name: true } },
        site:     { select: { id: true, name: true } },
      },
    });
  }

  async deleteMaterial(tenantId: string, materialId: string) {
    const entry = await this.prisma.materialEntry.findFirst({
      where: { id: materialId, tenant_id: tenantId },
    });
    if (!entry) throw new NotFoundException('자재비 기록을 찾을 수 없습니다.');
    return this.prisma.materialEntry.deleteMany({ where: { id: materialId, tenant_id: tenantId } });
  }

  // 현장별 자재비 합계
  async getSummary(tenantId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({
      where: { id: siteId, tenant_id: tenantId },
    });
    if (!site) throw new NotFoundException('현장을 찾을 수 없습니다.');

    const result = await this.prisma.materialEntry.aggregate({
      where: { tenant_id: tenantId, site_id: siteId },
      _sum: { supply_amount: true, tax_amount: true, total_amount: true },
      _count: true,
    });

    return {
      site_id:      siteId,
      site_name:    site.name,
      count:        result._count,
      supply_total: result._sum.supply_amount ?? 0,
      tax_total:    result._sum.tax_amount    ?? 0,
      grand_total:  result._sum.total_amount  ?? 0,
    };
  }
}
