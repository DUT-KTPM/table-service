import { Column, Entity, PrimaryColumn } from 'typeorm';
import { TableStatus } from '../../../domain/enums/table-status';
@Entity('tables')
export class TableOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ type: 'varchar', length: 50, unique: true }) name!: string;
  @Column('integer') capacity!: number;
  @Column({ type: 'varchar', length: 20 }) status!: TableStatus;
  @Column({
    name: 'current_order_id',
    type: 'uuid',
    nullable: true,
    unique: true,
  })
  currentOrderId!: string | null;
  @Column({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}
