import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { TenantNotFoundException } from '../exceptions/tenant-not-found.exception';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name);

  constructor(private prisma: PrismaService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // Exclude auth routes from tenant resolution if needed, though they might need it
    // For now, let's extract tenant first.
    let tenantIdOrSlug = req.headers['x-tenant-id'] as string;

    if (!tenantIdOrSlug) {
      const hostname = req.hostname;
      const parts = hostname.split('.');
      if (parts.length >= 3 && parts[0] !== 'www') {
        tenantIdOrSlug = parts[0];
      }
    }

    if (tenantIdOrSlug) {
      try {
        const tenant = await this.prisma.tenant.findFirst({
          where: {
            OR: [
              { id: tenantIdOrSlug },
              { slug: tenantIdOrSlug },
            ]
          }
        });

        if (!tenant) {
          throw new TenantNotFoundException(tenantIdOrSlug);
        }

        if (!tenant.isActive) {
          throw new TenantNotFoundException(tenantIdOrSlug);
        }

        (req as any).tenant = tenant;
      } catch (error) {
        this.logger.error(`Error resolving tenant: ${tenantIdOrSlug}`, error);
        throw new TenantNotFoundException(tenantIdOrSlug);
      }
    } else {
      // If no tenant is provided, we might be in an overarching admin context
      // Or they are accessing an unprotected route. Let decorators handle specific requires.
    }

    next();
  }
}
