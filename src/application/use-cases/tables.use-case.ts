import { Table } from '../../domain/entities/table';
import { TableStatus } from '../../domain/enums/table-status';
import { TableError } from '../../domain/errors/table.error';
import {
  ITableRepository,
  TableChanges,
} from '../../domain/repositories/table.repository';
import { toTableOutput } from '../dto/table-output';

export class TablesUseCase {
  constructor(
    private readonly tables: ITableRepository,
    private readonly newId: () => string,
    private readonly now: () => Date,
  ) {}
  async list() {
    return (await this.tables.findAll()).map(toTableOutput);
  }
  async get(id: string) {
    const table = await this.tables.findById(id);
    if (!table) throw new TableError('TABLE_NOT_FOUND');
    return toTableOutput(table);
  }
  async create(input: { name: string; capacity: number }) {
    return toTableOutput(
      await this.tables.insert(
        Table.create(this.newId(), input.name, input.capacity, this.now()),
      ),
    );
  }
  async update(id: string, changes: TableChanges) {
    return toTableOutput(await this.tables.updateInformation(id, changes));
  }
  async transition(
    id: string,
    target: TableStatus.AVAILABLE | TableStatus.INACTIVE,
  ) {
    return toTableOutput(await this.tables.transition(id, target));
  }
  async occupy(id: string, orderId: string) {
    const table = toTableOutput(await this.tables.tryOccupy(id, orderId));
    return {
      id: table.id,
      status: TableStatus.OCCUPIED,
      currentOrderId: table.currentOrderId!,
    };
  }
  async release(id: string, orderId: string) {
    const result = await this.tables.releaseIfOwned(id, orderId);
    const p = result.table.properties;
    return {
      released: result.released,
      status: p.status,
      currentOrderId: p.currentOrderId,
    };
  }
}
