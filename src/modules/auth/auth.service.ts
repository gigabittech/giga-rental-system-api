import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TenantService } from '../tenant/tenant.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private tenantService: TenantService,
  ) {}

  async register(registerDto: RegisterDto) {
    const { email, password, firstName, lastName, tenantName } = registerDto;

    // Create default tenant if not provided, or use provided
    const slug = tenantName
      ? tenantName.toLowerCase().replace(/[^a-z0-9]/g, '-')
      : `tenant-${Date.now()}`;
    const name = tenantName || 'My Default Tenant';

    let tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) {
      tenant = await this.tenantService.create({ name, slug });
    }

    const existingUser = await this.prisma.user.findUnique({
      where: {
        email_tenantId: {
          email,
          tenantId: tenant.id,
        },
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'User with this email already exists in this tenant',
      );
    }

    const hashedPassword = await bcrypt.hash(
      password,
      this.configService.get<number>('jwt.bcryptRounds', 12),
    );

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        tenantId: tenant.id,
        role: 'admin', // First user is admin
      },
    });

    return this.generateTokens(user.id, user.email, user.tenantId);
  }

  async login(loginDto: LoginDto, currentTenantId?: string) {
    let tenantId = currentTenantId;

    if (!tenantId) {
      // if they didn't pass a tenant context via header/subdomain, login dto might have it
      // for broader scope, we might need them to specify which tenant they are logging into if they belong to many
      // here we assume loginDto provides it, or we find first user by email
      const users = await this.prisma.user.findMany({
        where: { email: loginDto.email },
      });
      if (users.length === 0)
        throw new UnauthorizedException('Invalid credentials');

      if (users.length === 1) {
        tenantId = users[0].tenantId;
      } else {
        throw new UnauthorizedException('Please specify workspace to login');
      }
    }

    const user = await this.prisma.user.findUnique({
      where: {
        email_tenantId: {
          email: loginDto.email,
          tenantId,
        },
      },
      include: { tenant: true },
    });

    if (!user || !user.isActive || !user.tenant.isActive) {
      throw new UnauthorizedException(
        'Invalid credentials or inactive account',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateTokens(user.id, user.email, user.tenantId);
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Access Denied');
    }

    const refreshTokenMatches = await bcrypt.compare(
      refreshToken,
      user.refreshToken,
    );

    if (!refreshTokenMatches) {
      throw new UnauthorizedException('Access Denied');
    }

    return this.generateTokens(user.id, user.email, user.tenantId);
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
    return true;
  }

  private async generateTokens(
    userId: string,
    email: string,
    tenantId: string,
  ) {
    const payload = { sub: userId, email, tenantId };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.accessSecret')!,
        expiresIn: this.configService.get<string>('jwt.accessExpires') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.refreshSecret')!,
        expiresIn: this.configService.get<string>('jwt.refreshExpires') as any,
      }),
    ]);

    const hashedRefreshToken = await bcrypt.hash(
      refreshToken,
      this.configService.get<number>('jwt.bcryptRounds', 12),
    );

    // Save hashed refresh token to user
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: hashedRefreshToken },
    });

    // Also fetch the user to return
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        tenantId: true,
        tenant: {
          select: {
            id: true,
            slug: true,
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // We patch permissions to match frontend expectation
    const permissionsMap = {
      admin: [
        'products:read',
        'products:write',
        'products:delete',
        'inventory:read',
        'inventory:write',
        'reservations:read',
        'reservations:write',
        'reservations:delete',
        'customers:read',
        'customers:write',
        'customers:delete',
        'reports:read',
        'settings:read',
        'settings:write',
        'users:read',
        'users:write',
      ],
      manager: [
        'products:read',
        'products:write',
        'inventory:read',
        'inventory:write',
        'reservations:read',
        'reservations:write',
        'customers:read',
        'customers:write',
        'reports:read',
      ],
      staff: [
        'products:read',
        'inventory:read',
        'reservations:read',
        'reservations:write',
        'customers:read',
      ],
    };

    const userData = {
      ...user,
      permissions: (permissionsMap as any)[user.role] || [],
    };

    return {
      token: accessToken,
      refreshToken,
      user: userData,
      expiresIn: 15 * 60, // 15 mins manually returned for frontend expectation
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        tenantId: true,
      },
    });

    if (!user) throw new UnauthorizedException();

    return user;
  }
}
