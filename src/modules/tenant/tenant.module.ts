import { Global, Module } from '@nestjs/common';
import { TenantContextService } from './tenant-context.service';
import { TenantService } from './tenant.service';
import { TenantController } from './tenant.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [TenantContextService, TenantService],
  controllers: [TenantController],
  exports: [TenantContextService, TenantService],
})
export class TenantModule {}
