import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ReapplyDto } from './dto/reapply.dto';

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

  private generateInviteCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const part = (len: number) =>
      Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${part(4)}-${part(4)}`;
  }

  private async generateUniqueInviteCode(): Promise<string> {
    let code: string;
    let attempts = 0;
    do {
      code = this.generateInviteCode();
      const exists = await this.prisma.tenant.findUnique({ where: { invite_code: code } });
      if (!exists) break;
      attempts++;
    } while (attempts < 10);
    return code;
  }

  async register(dto: RegisterDto) {
    if (dto.role === 'OWNER') {
      return this.registerOwner(dto);
    } else {
      return this.registerEmployee(dto);
    }
  }

  private async registerOwner(dto: RegisterDto) {
    if (!dto.company_name) {
      throw new BadRequestException('회사명을 입력하세요.');
    }

    const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existingUser) {
      throw new ConflictException('이미 사용 중인 이메일입니다.');
    }

    const slug = this.generateSlug(dto.slug ?? dto.company_name);
    const invite_code = await this.generateUniqueInviteCode();
    const password_hash = await bcrypt.hash(dto.password, 10);

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.company_name,
        slug,
        invite_code,
        users: {
          create: {
            email: dto.email,
            password_hash,
            name: dto.name,
            role: 'OWNER',
            status: 'ACTIVE',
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

  private async registerEmployee(dto: RegisterDto) {
    if (!dto.invite_code) {
      throw new BadRequestException('회사 코드를 입력하세요.');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { invite_code: dto.invite_code },
    });
    if (!tenant) {
      throw new NotFoundException('유효하지 않은 회사 코드입니다.');
    }

    const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (existingUser) {
      if (existingUser.status === 'PENDING') {
        throw new ConflictException('이미 승인 대기 중입니다. 대표의 승인을 기다려주세요.');
      }
      if (existingUser.status === 'ACTIVE') {
        throw new ConflictException('이미 사용 중인 이메일입니다.');
      }
      // REJECTED: 재신청 허용 - 기존 계정을 PENDING으로 되돌림
      const password_hash = await bcrypt.hash(dto.password, 10);
      await this.prisma.user.update({
        where: { id: existingUser.id },
        data: {
          name: dto.name,
          password_hash,
          status: 'PENDING',
          is_active: false,
          tenant_id: tenant.id,
        },
      });
      return { pending: true, message: '가입 신청이 완료되었습니다. 대표의 승인을 기다려주세요.' };
    }

    const password_hash = await bcrypt.hash(dto.password, 10);
    await this.prisma.user.create({
      data: {
        tenant_id: tenant.id,
        email: dto.email,
        password_hash,
        name: dto.name,
        role: 'EMPLOYEE',
        status: 'PENDING',
        is_active: false,
      },
    });

    return { pending: true, message: '가입 신청이 완료되었습니다. 대표의 승인을 기다려주세요.' };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { tenant: true },
    });

    if (!user) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    if (user.status === 'PENDING') {
      throw new ForbiddenException('승인 대기 중입니다. 대표의 승인을 기다려주세요.');
    }
    if (user.status === 'REJECTED') {
      throw new ForbiddenException('가입이 거부되었습니다. 다시 신청할 수 있습니다.');
    }

    if (!user.is_active) {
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
    if (!user || !user.is_active || user.status !== 'ACTIVE') throw new UnauthorizedException();

    // 대표 계정에 초대 코드가 없으면 자동 생성
    if (user.role === 'OWNER' && !user.tenant.invite_code) {
      const invite_code = await this.generateUniqueInviteCode();
      user.tenant = await this.prisma.tenant.update({
        where: { id: user.tenant_id },
        data: { invite_code },
      });
    }

    return this.formatUser(user, user.tenant);
  }

  async getEmployees(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenant_id: tenantId, role: 'EMPLOYEE', status: 'ACTIVE' },
      select: { id: true, name: true, email: true, created_at: true },
      orderBy: { created_at: 'desc' },
    });
  }

  async getPendingEmployees(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenant_id: tenantId, status: 'PENDING' },
      select: { id: true, name: true, email: true, created_at: true },
      orderBy: { created_at: 'desc' },
    });
  }

  async approveEmployee(tenantId: string, employeeId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: employeeId, tenant_id: tenantId, status: 'PENDING' },
    });
    if (!user) throw new NotFoundException('해당 직원을 찾을 수 없습니다.');

    return this.prisma.user.update({
      where: { id: employeeId },
      data: { status: 'ACTIVE', is_active: true },
      select: { id: true, name: true, email: true, status: true },
    });
  }

  async rejectEmployee(tenantId: string, employeeId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: employeeId, tenant_id: tenantId, status: 'PENDING' },
    });
    if (!user) throw new NotFoundException('해당 직원을 찾을 수 없습니다.');

    return this.prisma.user.update({
      where: { id: employeeId },
      data: { status: 'REJECTED', is_active: false },
      select: { id: true, name: true, email: true, status: true },
    });
  }

  async reapply(dto: ReapplyDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');

    const isMatch = await bcrypt.compare(dto.password, user.password_hash);
    if (!isMatch) throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');

    if (user.status !== 'REJECTED') throw new ForbiddenException('재신청할 수 없는 계정입니다.');

    const tenant = await this.prisma.tenant.findUnique({ where: { invite_code: dto.invite_code } });
    if (!tenant) throw new NotFoundException('유효하지 않은 회사 코드입니다.');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { status: 'PENDING', is_active: false, tenant_id: tenant.id },
    });

    return { pending: true, message: '가입 신청이 완료되었습니다. 대표의 승인을 기다려주세요.' };
  }

  async removeEmployee(tenantId: string, employeeId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: employeeId, tenant_id: tenantId, role: 'EMPLOYEE', status: 'ACTIVE' },
    });
    if (!user) throw new NotFoundException('해당 직원을 찾을 수 없습니다.');

    return this.prisma.user.update({
      where: { id: employeeId },
      data: { status: 'REJECTED', is_active: false },
      select: { id: true, name: true, email: true, status: true },
    });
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
      id:     user.id,
      name:   user.name,
      email:  user.email,
      role:   user.role,
      status: user.status,
      tenant: {
        id:   tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        ...(user.role === 'OWNER' && { invite_code: tenant.invite_code }),
      },
    };
  }
}
