import { Table } from '../entities/table';
import { TableStatus } from '../enums/table-status';
export interface TableChanges {
  name?: string;
  capacity?: number;
}
export interface ITableRepository {
  findAll(): Promise<Table[]>;
  findById(id: string): Promise<Table | null>;
  insert(table: Table): Promise<Table>;
  updateInformation(id: string, changes: TableChanges): Promise<Table>;
  transition(
    id: string,
    target: TableStatus.AVAILABLE | TableStatus.INACTIVE,
  ): Promise<Table>;
  tryOccupy(id: string, orderId: string): Promise<Table>;
  releaseIfOwned(
    id: string,
    orderId: string,
  ): Promise<{ released: boolean; table: Table }>;
}
