import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { TenantContextService } from '../tenant/tenant-context.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const tenantId = this.tenantContext.getTenantId();
    const { password, ...rest } = createUserDto;
    
    const hashedPassword = await bcrypt.hash(
      password,
      this.configService.get<number>('jwt.bcryptRounds', 12),
    );

    const user = await this.prisma.user.create({
      data: {
        ...rest,
        password: hashedPassword,
        tenantId,
      },
    });

    const { password: _, refreshToken, ...result } = user;
    return result;
  }

  async findAll() {
    const tenantId = this.tenantContext.getTenantId();
    const users = await this.prisma.user.findMany({
      where: { tenantId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        tenantId: true,
        createdAt: true,
        updatedAt: true,
      }
    });
    return users;
  }

  async findOne(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    
    if (!user || user.tenantId !== tenantId) {
      throw new NotFoundException('User not found');
    }
    
    const { password, refreshToken, ...result } = user;
    return result;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const tenantId = this.tenantContext.getTenantId();
    await this.findOne(id); // Check existence in tenant

    let updateData: any = { ...updateUserDto };
    
    if (updateUserDto.password) {
      updateData.password = await bcrypt.hash(
        updateUserDto.password,
        this.configService.get<number>('jwt.bcryptRounds', 12),
      );
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
    });

    const { password, refreshToken, ...result } = user;
    return result;
  }
}
