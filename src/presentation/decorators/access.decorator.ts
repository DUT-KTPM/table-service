import { SetMetadata } from '@nestjs/common';
import { Role } from '../../application/ports/user-auth.port';
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const Callers = (...callers: string[]) =>
  SetMetadata('callers', callers);
