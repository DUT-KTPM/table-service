import { Table } from '../../../domain/entities/table';
import { TableOrmEntity } from '../entities/table.orm-entity';
export class TableMapper {
  static toDomain(row: TableOrmEntity): Table {
    return Table.rehydrate({
      id: row.id,
      name: row.name,
      capacity: row.capacity,
      status: row.status,
      currentOrderId: row.currentOrderId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
  static toOrm(table: Table): TableOrmEntity {
    return Object.assign(new TableOrmEntity(), table.properties);
  }
}
