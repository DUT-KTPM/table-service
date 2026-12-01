import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
@Injectable()
export class NonemptyBodyPipe implements PipeTransform {
  transform(value: unknown): unknown {
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      !Object.values(value).some((item) => item !== undefined)
    )
      throw new BadRequestException(
        'Request body must contain at least one property',
      );
    return value;
  }
}
