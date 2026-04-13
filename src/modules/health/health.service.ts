import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { Socket } from 'node:net';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async checkDatabase() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      provider: 'postgresql',
    };
  }

  async checkRedis() {
    const host = this.configService.get<string>('redis.host', 'localhost');
    const port = this.configService.get<number>('redis.port', 6379);

    await new Promise<void>((resolve, reject) => {
      const socket = new Socket();
      const timeout = setTimeout(() => {
        socket.destroy();
        reject(new Error('Redis ping timed out'));
      }, 2000);

      socket.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      socket.connect(port, host, () => {
        clearTimeout(timeout);
        socket.end();
        resolve();
      });
    });

    return {
      status: 'ok',
      host,
      port,
    };
  }
}
