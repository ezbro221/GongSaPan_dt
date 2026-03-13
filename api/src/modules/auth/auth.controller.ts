import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ReapplyDto } from './dto/reapply.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // 로그인/회원가입: 1분에 10회 제한 (브루트포스 방지)
  @Post('register')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('reapply')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  reapply(@Body() dto: ReapplyDto) {
    return this.authService.reapply(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: JwtPayload) {
    return this.authService.me(user.sub);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMe(@CurrentUser() user: JwtPayload, @Body() dto: UpdateProfileDto) {
    return this.authService.updateMe(user.sub, dto);
  }

  @Get('employees')
  @UseGuards(JwtAuthGuard)
  getEmployees(@CurrentUser() user: JwtPayload) {
    if (user.role !== 'OWNER') throw new ForbiddenException('권한이 없습니다.');
    return this.authService.getEmployees(user.tenant_id);
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  getPendingEmployees(@CurrentUser() user: JwtPayload) {
    if (user.role !== 'OWNER') throw new ForbiddenException('권한이 없습니다.');
    return this.authService.getPendingEmployees(user.tenant_id);
  }

  @Patch('employees/:id/approve')
  @UseGuards(JwtAuthGuard)
  approveEmployee(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    if (user.role !== 'OWNER') throw new ForbiddenException('권한이 없습니다.');
    return this.authService.approveEmployee(user.tenant_id, id);
  }

  @Patch('employees/:id/reject')
  @UseGuards(JwtAuthGuard)
  rejectEmployee(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    if (user.role !== 'OWNER') throw new ForbiddenException('권한이 없습니다.');
    return this.authService.rejectEmployee(user.tenant_id, id);
  }

  @Patch('employees/:id/remove')
  @UseGuards(JwtAuthGuard)
  removeEmployee(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    if (user.role !== 'OWNER') throw new ForbiddenException('권한이 없습니다.');
    return this.authService.removeEmployee(user.tenant_id, id);
  }
}
