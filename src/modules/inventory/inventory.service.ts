import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { TenantContextService } from '../tenant/tenant-context.service';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createInventoryDto: CreateInventoryDto) {
    const tenantId = this.tenantContext.getTenantId();
    
    // Validate product exists in tenant
    const product = await this.prisma.product.findUnique({
      where: { id: createInventoryDto.productId },
    });
    
    if (!product || product.tenantId !== tenantId) {
      throw new NotFoundException('Product not found in this tenant');
    }

    return this.prisma.inventory.create({
      data: {
        ...createInventoryDto,
        tenantId,
        availableQuantity: createInventoryDto.totalQuantity,
        reservedQuantity: 0,
      },
    });
  }

  async findAll() {
    const tenantId = this.tenantContext.getTenantId();
    return this.prisma.inventory.findMany({
      where: { tenantId },
      include: { product: true },
    });
  }

  async findOne(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const inventory = await this.prisma.inventory.findUnique({
      where: { id },
      include: { product: true },
    });

    if (!inventory || inventory.tenantId !== tenantId) {
      throw new NotFoundException('Inventory item not found');
    }

    return inventory;
  }

  async update(id: string, updateInventoryDto: UpdateInventoryDto) {
    await this.findOne(id);
    return this.prisma.inventory.update({
      where: { id },
      data: updateInventoryDto,
    });
  }

  async delete(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const inventory = await this.findOne(id);

    if (inventory.reservedQuantity > 0) {
      throw new Error('Cannot delete inventory item with active reservations');
    }

    return this.prisma.inventory.delete({
      where: { id },
    });
  }
}
