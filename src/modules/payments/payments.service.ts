import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentQueryDto } from './dto/payment-query.dto';
import { TenantContextService } from '../tenant/tenant-context.service';
import { paginate } from '../../common/utils/pagination';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createPaymentDto: CreatePaymentDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { reservationId, amount } = createPaymentDto;

    // Validate reservation
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!reservation || reservation.tenantId !== tenantId) {
      throw new NotFoundException('Reservation not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          ...createPaymentDto,
          tenantId,
          status: 'completed', // Simplified for now
        },
      });

      // Update reservation depositPaid if applicable
      if (amount >= reservation.depositAmount) {
        await tx.reservation.update({
          where: { id: reservationId },
          data: { depositPaid: true },
        });
      }

      return payment;
    });
  }

  async findAll(query: PaymentQueryDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { page, limit, reservationId } = query;
    const { take, skip } = paginate(page, limit);

    const where: any = { tenantId };
    if (reservationId) where.reservationId = reservationId;

    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payment.count({ where }),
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
    const payment = await this.prisma.payment.findUnique({
      where: { id },
    });

    if (!payment || payment.tenantId !== tenantId) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }
}
