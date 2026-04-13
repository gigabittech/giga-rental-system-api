import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';
import { ReservationQueryDto } from './dto/reservation-query.dto';
import { TenantContextService } from '../tenant/tenant-context.service';
import { paginate } from '../../common/utils/pagination';
import { DateHelper } from '../../common/utils/date.helper';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createReservationDto: CreateReservationDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { items, startDate, endDate, ...rest } = createReservationDto;

    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = DateHelper.diffDays(start, end) || 1;

    // 1. Check Availability for each product
    for (const item of items) {
      const inventory = await this.prisma.inventory.findFirst({
        where: { productId: item.productId, tenantId },
      });

      if (!inventory || inventory.availableQuantity < item.quantity) {
        throw new BadRequestException(
          `Product ${item.productId} is not available in requested quantity`,
        );
      }
    }

    // 2. Calculate totals
    let subtotal = 0;
    const reservationItems = items.map((item) => {
      const totalPrice = item.quantity * item.unitPrice * days;
      subtotal += totalPrice;
      return {
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice,
        notes: item.notes,
      };
    });

    const totalAmount = subtotal; // Simplified (excluding tax/discount)

    // 3. Create reservation in a transaction
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.create({
        data: {
          ...rest,
          tenantId,
          startDate: start,
          endDate: end,
          subtotal,
          totalAmount,
          items: {
            create: reservationItems,
          },
        },
        include: { items: true },
      });

      return reservation;
    });
  }

  async findAll(query: ReservationQueryDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { page, limit, status, customerId } = query;
    const { take, skip } = paginate(page, limit);

    const where: any = { tenantId };
    if (status) where.status = status;
    if (customerId) where.customerId = customerId;

    const [data, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        take,
        skip,
        include: { customer: true, items: { include: { product: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reservation.count({ where }),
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
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } },
        payments: true,
      },
    });

    if (!reservation || reservation.tenantId !== tenantId) {
      throw new NotFoundException('Reservation not found');
    }

    return reservation;
  }

  async confirm(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const reservation = await this.findOne(id);

    if (reservation.status !== 'draft') {
      throw new BadRequestException('Only draft reservations can be confirmed');
    }

    return this.prisma.$transaction(async (tx) => {
      // Reserve inventory logic
      for (const item of reservation.items) {
        const inventory = await tx.inventory.findFirst({
          where: { productId: item.productId, tenantId },
        });

        if (!inventory || inventory.availableQuantity < item.quantity) {
          throw new BadRequestException(
            `Insufficient inventory for product ${item.productId}`,
          );
        }

        await tx.inventory.update({
          where: { id: inventory.id },
          data: {
            availableQuantity: { decrement: item.quantity },
            reservedQuantity: { increment: item.quantity },
          },
        });
      }

      return tx.reservation.update({
        where: { id },
        data: { status: 'confirmed' },
      });
    });
  }

  async cancel(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const reservation = await this.findOne(id);

    if (
      reservation.status === 'cancelled' ||
      reservation.status === 'completed'
    ) {
      throw new BadRequestException(
        'Completed or already cancelled reservations cannot be cancelled',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Release inventory if it was confirmed/active
      if (['confirmed', 'active'].includes(reservation.status)) {
        for (const item of reservation.items) {
          const inventory = await tx.inventory.findFirst({
            where: { productId: item.productId, tenantId },
          });

          if (inventory) {
            await tx.inventory.update({
              where: { id: inventory.id },
              data: {
                availableQuantity: { increment: item.quantity },
                reservedQuantity: { decrement: item.quantity },
              },
            });
          }
        }
      }

      return tx.reservation.update({
        where: { id },
        data: { status: 'cancelled' },
      });
    });
  }

  async complete(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const reservation = await this.findOne(id);

    if (reservation.status !== 'active') {
      throw new BadRequestException(
        'Only active reservations can be completed',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Release reservation hold but don't restore available if it's consumed?
      // Traditional equipment rental: item comes back, so release back to available.
      for (const item of reservation.items) {
        const inventory = await tx.inventory.findFirst({
          where: { productId: item.productId, tenantId },
        });

        if (inventory) {
          await tx.inventory.update({
            where: { id: inventory.id },
            data: {
              availableQuantity: { increment: item.quantity },
              reservedQuantity: { decrement: item.quantity },
            },
          });
        }
      }

      return tx.reservation.update({
        where: { id },
        data: { status: 'completed' },
      });
    });
  }
}
