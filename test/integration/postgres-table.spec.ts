import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { createMigrationOptions } from '../../src/infrastructure/config/database.config';
import { TableOrmEntity } from '../../src/infrastructure/persistence/entities/table.orm-entity';
import { CreateTables1796000000000 } from '../../src/infrastructure/persistence/migrations/1796000000000-create-tables';
import { PostgresTableRepository } from '../../src/infrastructure/persistence/repositories/postgres-table.repository';
import { TablesUseCase } from '../../src/application/use-cases/tables.use-case';
import { TableStatus } from '../../src/domain/enums/table-status';
import { ownedTestDatabaseUrl } from '../support/owned-database';
import { seedTables } from '../../src/infrastructure/persistence/database-command';

// Opt-in only: a separately authorized, empty owned Neon database. Never use runtime data.
const enabled = process.env.RUN_OWNED_DB_TESTS === 'true';
(enabled ? describe : describe.skip)(
  'real PostgreSQL ownership and constraints',
  () => {
    let source: DataSource;
    let tables: TablesUseCase;
    const created: string[] = [];
    const prefix = 'test-' + randomUUID().slice(0, 8);
    beforeAll(async () => {
      const url = ownedTestDatabaseUrl();
      source = new DataSource({
        ...createMigrationOptions(url),
        entities: [TableOrmEntity],
        migrations: [CreateTables1796000000000],
      });
      await source.initialize();
      await source.runMigrations();
      tables = new TablesUseCase(
        new PostgresTableRepository(source),
        randomUUID,
        () => new Date(),
      );
    });
    afterAll(async () => {
      if (source?.isInitialized) {
        for (const id of created)
          await source.getRepository(TableOrmEntity).delete(id);
        await source.destroy();
      }
    });
    async function create(name: string) {
      const table = await tables.create({ name: prefix + name, capacity: 4 });
      created.push(table.id);
      return table;
    }
    it('seeds real rows idempotently without resetting an occupied table', async () => {
      const repository = source.getRepository(TableOrmEntity);
      const before = new Set((await repository.find()).map((row) => row.id));
      await seedTables(source);
      const rows = await repository.find();
      const inserted = rows.filter((row) => !before.has(row.id));
      created.push(...inserted.map((row) => row.id));
      expect(
        rows.filter((row) => /^Bàn \d{2}$/.test(row.name)).length,
      ).toBeGreaterThanOrEqual(10);
      if (inserted[0]) await tables.occupy(inserted[0].id, randomUUID());
      const snapshot = await repository.find({ order: { id: 'ASC' } });
      await seedTables(source);
      expect(await repository.find({ order: { id: 'ASC' } })).toEqual(snapshot);
    });
    it('round-trips information and rejects duplicate names', async () => {
      const table = await create('info');
      expect(await tables.get(table.id)).toEqual(table);
      await expect(
        tables.create({ name: table.name, capacity: 2 }),
      ).rejects.toMatchObject({ code: 'TABLE_NAME_EXISTS' });
      expect((await tables.update(table.id, { capacity: 6 })).capacity).toBe(6);
    });
    it('allows one concurrent owner, replays the winner and preserves ownership on wrong release', async () => {
      const table = await create('race');
      const owners = [randomUUID(), randomUUID()];
      const result = await Promise.allSettled(
        owners.map((owner) => tables.occupy(table.id, owner)),
      );
      expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const winner = owners[result.findIndex((r) => r.status === 'fulfilled')];
      const loser = owners.find((o) => o !== winner)!;
      const before = await tables.get(table.id);
      await tables.occupy(table.id, winner);
      expect(await tables.get(table.id)).toEqual(before);
      expect(await tables.release(table.id, loser)).toMatchObject({
        released: false,
        currentOrderId: winner,
      });
      await expect(
        tables.transition(table.id, TableStatus.INACTIVE),
      ).rejects.toMatchObject({ code: 'TABLE_INVALID_STATE' });
      expect(await tables.release(table.id, winner)).toEqual({
        released: true,
        status: 'AVAILABLE',
        currentOrderId: null,
      });
      expect((await tables.release(table.id, winner)).released).toBe(false);
      await tables.occupy(table.id, loser);
      expect((await tables.release(table.id, winner)).released).toBe(false);
      expect((await tables.get(table.id)).currentOrderId).toBe(loser);
    });
    it('guards activation and occupation of inactive tables', async () => {
      const table = await create('inactive');
      await tables.transition(table.id, TableStatus.INACTIVE);
      await expect(tables.occupy(table.id, randomUUID())).rejects.toMatchObject(
        { code: 'TABLE_INACTIVE' },
      );
      await tables.transition(table.id, TableStatus.AVAILABLE);
      expect((await tables.get(table.id)).status).toBe('AVAILABLE');
    });
  },
);
