import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

@Injectable()
export class TenantContextService {
  private readonly als = new AsyncLocalStorage<string>();

  runWithTenant<T>(tenantId: string, callback: () => T): T {
    return this.als.run(tenantId, callback);
  }

  getTenantId(): string {
    const tenantId = this.als.getStore();
    if (!tenantId) {
      throw new UnauthorizedException(
        'Tenant context not found. Ensure request goes through tenant middleware.',
      );
    }
    return tenantId;
  }

  getTenantIdOptional(): string | undefined {
    return this.als.getStore();
  }
}
