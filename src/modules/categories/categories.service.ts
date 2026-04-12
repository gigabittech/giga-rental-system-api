import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TenantContextService } from '../tenant/tenant-context.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private prisma: PrismaService,
    private tenantContext: TenantContextService,
  ) {}

  async create(createCategoryDto: CreateCategoryDto) {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.category.create({
      data: {
        ...createCategoryDto,
        tenantId,
      },
    });
  }

  async findAll() {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.category.findMany({
      where: { tenantId, isActive: true },
      include: {
        children: true,
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async findOne(id: string) {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.category.findFirst({
      where: { id, tenantId },
      include: {
        children: true,
        parent: true,
        products: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
      },
    });
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.category.update({
      where: { id, tenantId },
      data: updateCategoryDto,
    });
  }

  async remove(id: string) {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.category.update({
      where: { id, tenantId },
      data: { isActive: false },
    });
  }
}