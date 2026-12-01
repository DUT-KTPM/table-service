import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { TableError } from '../../domain/errors/table.error';
import { AccessError } from '../../application/errors/access.error';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (exception instanceof TableError || exception instanceof AccessError) {
      const statuses: Record<string, number> = {
        TABLE_NOT_FOUND: 404,
        TABLE_NAME_EXISTS: 409,
        TABLE_INVALID_STATE: 409,
        TABLE_INACTIVE: 409,
        TABLE_OCCUPIED: 409,
        UNAUTHORIZED: 401,
        FORBIDDEN: 403,
        ACCOUNT_LOCKED: 403,
        DEPENDENCY_UNAVAILABLE: 503,
      };
      host
        .switchToHttp()
        .getResponse<Response>()
        .status(statuses[exception.code])
        .json({
          error: {
            code: exception.code,
            message: exception.code.toLowerCase().replaceAll('_', ' '),
            details: null,
          },
        });
      return;
    }
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    let code =
      status === 400
        ? 'VALIDATION_ERROR'
        : status === 404
          ? 'NOT_FOUND'
          : 'HTTP_ERROR';
    let message = 'Request failed';
    let details: Record<string, unknown> | null = null;
    if (status >= 500) {
      code = 'INTERNAL_SERVER_ERROR';
      message = 'Internal server error';
    } else if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (typeof body === 'string') message = body;
      else {
        const value = body as { message?: unknown };
        if (typeof value.message === 'string') message = value.message;
        else if (Array.isArray(value.message)) {
          message = 'Request validation failed';
          details = {
            messages: value.message.filter(
              (item): item is string => typeof item === 'string',
            ),
          };
        }
      }
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ error: { code, message, details } });
  }
}
