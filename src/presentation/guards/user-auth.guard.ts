import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthorizeUseCase } from '../../application/use-cases/authorize.use-case';
import { AccessError } from '../../application/errors/access.error';
import { Role } from '../../application/ports/user-auth.port';
@Injectable()
export class UserAuthGuard implements CanActivate {
  constructor(
    private readonly authorize: AuthorizeUseCase,
    private readonly reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const header = context.switchToHttp().getRequest<Request>()
      .headers.authorization;
    const match =
      typeof header === 'string'
        ? /^Bearer ([A-Za-z0-9_.-]+)$/i.exec(header)
        : null;
    if (!match) throw new AccessError('UNAUTHORIZED');
    const roles =
      this.reflector.getAllAndOverride<Role[]>('roles', [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    await this.authorize.user(match[1], roles);
    return true;
  }
}
