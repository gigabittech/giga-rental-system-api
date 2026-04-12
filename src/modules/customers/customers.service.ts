import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { TenantContextService } from '../tenant/tenant-context.service';
import { paginate } from '../../common/utils/pagination';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createCustomerDto: CreateCustomerDto) {
    const tenantId = this.tenantContext.getTenantId();
    return this.prisma.customer.create({
      data: {
        ...createCustomerDto,
        tenantId,
      },
    });
  }

  async findAll(query: any) {
    const tenantId = this.tenantContext.getTenantId();
    const { page, limit, search } = query;
    const { take, skip } = paginate(page, limit);

    const where: any = { tenantId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      data,
      meta: {
        page: Number(page) || 1,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async findOne(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        reservations: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer || customer.tenantId !== tenantId) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }

  async update(id: string, updateCustomerDto: UpdateCustomerDto) {
    await this.findOne(id);
    return this.prisma.customer.update({
      where: { id },
      data: updateCustomerDto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.customer.delete({
      where: { id },
    });
  }

  async getReservations(id: string, query: any) {
    const tenantId = this.tenantContext.getTenantId();
    await this.findOne(id);
    
    const { page, limit } = query;
    const { take, skip } = paginate(page, limit);

    const [data, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where: { customerId: id, tenantId },
        take,
        skip,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reservation.count({ where: { customerId: id, tenantId } }),
    ]);

    return {
      data,
      meta: {
        page: Number(page) || 1,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    };
  }
}
