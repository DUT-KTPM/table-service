import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import {
  createDatabaseOptions,
  createMigrationOptions,
} from '../config/database.config';
import { TableOrmEntity } from './entities/table.orm-entity';
import { CreateTables1796000000000 } from './migrations/1796000000000-create-tables';

export async function seedTables(source: DataSource): Promise<void> {
  await source.transaction(async (manager) => {
    for (let number = 1; number <= 10; number++) {
      await manager.query(
        `INSERT INTO tables(id, name, capacity) VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING`,
        [randomUUID(), 'Bàn ' + String(number).padStart(2, '0'), 4],
      );
    }
  });
}
export async function databaseCommand(
  command: string | undefined,
): Promise<void> {
  if (!['migrate', 'seed'].includes(command ?? ''))
    throw new Error('Unknown database command');
  try {
    process.loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const runtime = createDatabaseOptions(process.env.DATABASE_URL);
  const options = createMigrationOptions(process.env.DIRECT_DATABASE_URL);
  const runtimeHost = new URL(runtime.url!).hostname.replace('-pooler.', '.');
  if (runtimeHost !== new URL(options.url!).hostname)
    throw new Error('Database endpoints must target the same owned project');
  const source = new DataSource({
    ...options,
    entities: [TableOrmEntity],
    migrations: [CreateTables1796000000000],
  });
  try {
    await source.initialize();
    if (command === 'migrate')
      await source.runMigrations({ transaction: 'all' });
    else await seedTables(source);
  } finally {
    if (source.isInitialized) await source.destroy();
  }
}
if (require.main === module) {
  void databaseCommand(process.argv[2])
    .then(() => console.log('Database command completed.'))
    .catch(() => {
      console.error(
        'Database command failed. Check the owned database configuration and migration state.',
      );
      process.exitCode = 1;
    });
}
