import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private generateSlug(base: string): string {
    const cleaned = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const suffix = Date.now().toString(36);
    return cleaned.length >= 2 ? `${cleaned}-${suffix}` : `company-${suffix}`;
  }

  async register(dto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException('이미 사용 중인 이메일입니다.');
    }

    const slug = this.generateSlug(dto.slug ?? dto.company_name);

    const password_hash = await bcrypt.hash(dto.password, 10);

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.company_name,
        slug,
        users: {
          create: {
            email: dto.email,
            password_hash,
            name: dto.name,
            role: 'OWNER',
          },
        },
        attendance_code_rules: {
          createMany: {
            data: [
              { code: 'D', label: '정일',   weight: 1.0 },
              { code: 'A', label: '오전반', weight: 0.5 },
              { code: 'F', label: '연장',   weight: 1.5 },
              { code: 'N', label: '야간',   weight: 2.0 },
            ],
          },
        },
      },
      include: { users: true },
    });

    const user = tenant.users[0];
    const token = this.issueToken(user.id, tenant.id, user.role, user.email);

    return { access_token: token, user: this.formatUser(user, tenant) };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { tenant: true },
    });

    if (!user || !user.is_active) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const isMatch = await bcrypt.compare(dto.password, user.password_hash);
    if (!isMatch) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const token = this.issueToken(user.id, user.tenant_id, user.role, user.email);
    return { access_token: token, user: this.formatUser(user, user.tenant) };
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();

    const updates: { name?: string; password_hash?: string } = {};
    if (dto.name) updates.name = dto.name;
    if (dto.password) {
      if (!dto.current_password) throw new BadRequestException('현재 비밀번호를 입력하세요.');
      const isMatch = await bcrypt.compare(dto.current_password, user.password_hash);
      if (!isMatch) throw new BadRequestException('현재 비밀번호가 올바르지 않습니다.');
      updates.password_hash = await bcrypt.hash(dto.password, 10);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: updates,
      include: { tenant: true },
    });
    return this.formatUser(updated, updated.tenant);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { tenant: true },
    });
    if (!user) throw new UnauthorizedException();
    return this.formatUser(user, user.tenant);
  }

  private issueToken(userId: string, tenantId: string, role: string, email: string) {
    return this.jwtService.sign({
      sub:       userId,
      tenant_id: tenantId,
      role,
      email,
    });
  }

  private formatUser(user: any, tenant: any) {
    return {
      id:    user.id,
      name:  user.name,
      email: user.email,
      role:  user.role,
      tenant: {
        id:   tenant.id,
        name: tenant.name,
        slug: tenant.slug,
      },
    };
  }
}
