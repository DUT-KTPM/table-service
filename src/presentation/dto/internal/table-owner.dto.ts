import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
export class TableOwnerDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() orderId!: string;
}
