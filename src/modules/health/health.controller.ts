import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async rootHealth() {
    return this.appHealth();
  }

  @Get('app')
  async appHealth() {
    return {
      status: 'ok',
      service: 'giga-rental-system-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('db')
  async dbHealth() {
    const db = await this.healthService.checkDatabase();
    return {
      status: 'ok',
      checks: {
        db,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Get('redis')
  async redisHealth() {
    const redis = await this.healthService.checkRedis();
    return {
      status: 'ok',
      checks: {
        redis,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
