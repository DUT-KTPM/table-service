import { ApiProperty } from '@nestjs/swagger';
import { TableStatus } from '../../../domain/enums/table-status';
export class TableResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ maxLength: 50 }) name!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  capacity!: number;
  @ApiProperty({ enum: TableStatus }) status!: TableStatus;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  currentOrderId!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
export class OccupyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['OCCUPIED'] }) status!: string;
  @ApiProperty({ format: 'uuid' }) currentOrderId!: string;
}
export class ReleaseResponseDto {
  @ApiProperty() released!: boolean;
  @ApiProperty({ enum: TableStatus }) status!: TableStatus;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  currentOrderId!: string | null;
}
