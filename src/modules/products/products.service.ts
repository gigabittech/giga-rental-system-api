import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { TenantContextService } from '../tenant/tenant-context.service';
import { paginate } from '../../common/utils/pagination';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createProductDto: CreateProductDto) {
    const tenantId = this.tenantContext.getTenantId();
    return this.prisma.product.create({
      data: {
        ...createProductDto,
        tenantId,
      },
    });
  }

  async findAll(query: ProductQueryDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { page, limit, search, categoryId, available } = query;
    const { take, skip } = paginate(page, limit);

    const where: any = { tenantId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (available !== undefined) {
      where.available = available === 'true';
    }

    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data,
      meta: {
        page: Number(page),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async findOne(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product || product.tenantId !== tenantId) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    await this.findOne(id); // validates existence and tenant

    return this.prisma.product.update({
      where: { id },
      data: updateProductDto as any,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.product.update({
      where: { id },
      data: { available: false },
    });
  }

  async getInventory(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    await this.findOne(id);

    return this.prisma.inventory.findMany({
      where: {
        productId: id,
        tenantId,
      },
    });
  }
}
