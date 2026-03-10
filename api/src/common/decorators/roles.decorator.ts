import { SetMetadata } from '@nestjs/common';

export type UserRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'VIEWER';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
