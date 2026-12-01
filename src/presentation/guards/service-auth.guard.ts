import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthorizeUseCase } from '../../application/use-cases/authorize.use-case';
import { AccessError } from '../../application/errors/access.error';
@Injectable()
export class ServiceAuthGuard implements CanActivate {
  constructor(
    private readonly authorize: AuthorizeUseCase,
    private readonly reflector: Reflector,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    const headers = context.switchToHttp().getRequest<Request>().headers;
    const name = headers['x-service-name'];
    const token = headers['x-service-token'];
    if (typeof name !== 'string' || typeof token !== 'string')
      throw new AccessError('UNAUTHORIZED');
    const callers =
      this.reflector.getAllAndOverride<string[]>('callers', [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    this.authorize.service(name, token, callers);
    return true;
  }
}
