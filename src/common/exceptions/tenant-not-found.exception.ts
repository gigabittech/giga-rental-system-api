import { HttpException, HttpStatus } from '@nestjs/common';

export class TenantNotFoundException extends HttpException {
  constructor(tenantIdOrSlug?: string) {
    const message = tenantIdOrSlug
      ? `Tenant with ID/Slug '${tenantIdOrSlug}' not found`
      : 'Tenant not found';
    super(
      {
        success: false,
        error: {
          code: 'TENANT_NOT_FOUND',
          message,
        },
      },
      HttpStatus.NOT_FOUND,
    );
  }
}