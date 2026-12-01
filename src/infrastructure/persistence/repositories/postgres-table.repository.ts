import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { Table } from '../../../domain/entities/table';
import { TableStatus } from '../../../domain/enums/table-status';
import { TableError } from '../../../domain/errors/table.error';
import {
  ITableRepository,
  TableChanges,
} from '../../../domain/repositories/table.repository';
import { TableOrmEntity } from '../entities/table.orm-entity';
import { TableMapper } from '../mappers/table.mapper';

export class PostgresTableRepository implements ITableRepository {
  constructor(private readonly source: DataSource) {}
  async findAll(): Promise<Table[]> {
    return (
      await this.source
        .getRepository(TableOrmEntity)
        .find({ order: { name: 'ASC', id: 'ASC' } })
    ).map(TableMapper.toDomain);
  }
  async findById(id: string): Promise<Table | null> {
    const row = await this.source
      .getRepository(TableOrmEntity)
      .findOneBy({ id });
    return row ? TableMapper.toDomain(row) : null;
  }
  async insert(table: Table): Promise<Table> {
    try {
      await this.source
        .getRepository(TableOrmEntity)
        .insert(TableMapper.toOrm(table));
      return table;
    } catch (error) {
      this.rethrow(error);
    }
  }
  async updateInformation(id: string, changes: TableChanges): Promise<Table> {
    try {
      return await this.source.transaction(async (manager) => {
        const row = await this.lock(manager, id);
        if (changes.name !== undefined) row.name = changes.name;
        if (changes.capacity !== undefined) row.capacity = changes.capacity;
        row.updatedAt = new Date();
        return TableMapper.toDomain(await manager.save(row));
      });
    } catch (error) {
      this.rethrow(error);
    }
  }
  async transition(
    id: string,
    target: TableStatus.AVAILABLE | TableStatus.INACTIVE,
  ): Promise<Table> {
    return this.source.transaction(async (manager) => {
      const row = await this.lock(manager, id);
      TableMapper.toDomain(row).assertCanTransition(target);
      const expected = row.status;
      await manager
        .createQueryBuilder()
        .update(TableOrmEntity)
        .set({ status: target, updatedAt: () => 'now()' })
        .where('id = :id AND status = :expected', { id, expected })
        .execute();
      return this.read(manager, id);
    });
  }
  async tryOccupy(id: string, orderId: string): Promise<Table> {
    try {
      return await this.source.transaction(async (manager) => {
        const row = await this.lock(manager, id);
        const table = TableMapper.toDomain(row);
        if (!table.shouldOccupy(orderId)) return table;
        await manager
          .createQueryBuilder()
          .update(TableOrmEntity)
          .set({
            status: TableStatus.OCCUPIED,
            currentOrderId: orderId,
            updatedAt: () => 'now()',
          })
          .where('id = :id AND status = :status AND current_order_id IS NULL', {
            id,
            status: TableStatus.AVAILABLE,
          })
          .execute();
        return this.read(manager, id);
      });
    } catch (error) {
      this.rethrow(error);
    }
  }
  async releaseIfOwned(
    id: string,
    orderId: string,
  ): Promise<{ released: boolean; table: Table }> {
    return this.source.transaction(async (manager) => {
      await this.lock(manager, id);
      const result = await manager
        .createQueryBuilder()
        .update(TableOrmEntity)
        .set({
          status: TableStatus.AVAILABLE,
          currentOrderId: null,
          updatedAt: () => 'now()',
        })
        .where(
          'id = :id AND status = :status AND current_order_id = :orderId',
          { id, status: TableStatus.OCCUPIED, orderId },
        )
        .execute();
      return {
        released: result.affected === 1,
        table: await this.read(manager, id),
      };
    });
  }
  private async lock(
    manager: EntityManager,
    id: string,
  ): Promise<TableOrmEntity> {
    const row = await manager
      .getRepository(TableOrmEntity)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!row) throw new TableError('TABLE_NOT_FOUND');
    return row;
  }
  private async read(manager: EntityManager, id: string): Promise<Table> {
    return TableMapper.toDomain(
      await manager.getRepository(TableOrmEntity).findOneByOrFail({ id }),
    );
  }
  private rethrow(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driver = error.driverError as {
        code?: string;
        constraint?: string;
      };
      if (driver.code === '23505') {
        if (driver.constraint === 'uq_tables_name')
          throw new TableError('TABLE_NAME_EXISTS');
        if (driver.constraint === 'uq_tables_current_order')
          throw new TableError('TABLE_OCCUPIED');
      }
    }
    throw error;
  }
}
