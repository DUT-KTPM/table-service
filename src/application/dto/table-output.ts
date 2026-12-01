import { Table } from '../../domain/entities/table';
import { TableStatus } from '../../domain/enums/table-status';
export interface TableOutput {
  id: string;
  name: string;
  capacity: number;
  status: TableStatus;
  currentOrderId: string | null;
  createdAt: string;
  updatedAt: string;
}
export function toTableOutput(table: Table): TableOutput {
  const p = table.properties;
  return {
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}
