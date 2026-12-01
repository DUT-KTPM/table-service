import { INestApplication } from '@nestjs/common';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { createApplication } from '../../src/create-application';
import { TablesUseCase } from '../../src/application/use-cases/tables.use-case';
import { TableOrmEntity } from '../../src/infrastructure/persistence/entities/table.orm-entity';
import { CreateTables1796000000000 } from '../../src/infrastructure/persistence/migrations/1796000000000-create-tables';
import { createMigrationOptions } from '../../src/infrastructure/config/database.config';
import { ownedTestDatabaseUrl } from '../support/owned-database';

(process.env.RUN_OWNED_DB_TESTS === 'true' ? describe : describe.skip)(
  'Table application with real PostgreSQL and internal auth',
  () => {
    let app: INestApplication;
    let tableId: string;
    const original = { ...process.env };
    const orderToken = randomUUID();
    const billingToken = randomUUID();
    beforeAll(async () => {
      const url = ownedTestDatabaseUrl();
      const source = new DataSource({
        ...createMigrationOptions(url),
        migrations: [CreateTables1796000000000],
      });
      try {
        await source.initialize();
        await source.runMigrations();
      } finally {
        if (source.isInitialized) await source.destroy();
      }
      const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
      Object.assign(process.env, {
        NODE_ENV: 'test',
        DATABASE_ENABLED: 'true',
        DATABASE_URL: url,
        JWT_PUBLIC_KEY: publicKey
          .export({ type: 'spki', format: 'pem' })
          .toString(),
        USER_SERVICE_URL: 'http://127.0.0.1:1',
        TABLE_TO_USER_SERVICE_TOKEN: randomUUID(),
        ORDER_SERVICE_TOKEN: orderToken,
        BILLING_SERVICE_TOKEN: billingToken,
      });
      app = await createApplication();
      await app.init();
      tableId = (
        await app
          .get(TablesUseCase)
          .create({ name: 'e2e-' + randomUUID(), capacity: 4 })
      ).id;
    });
    afterAll(async () => {
      if (app) {
        if (tableId)
          await app
            .get(DataSource)
            .getRepository(TableOrmEntity)
            .delete(tableId);
        await app.close();
      }
      process.env = original;
    });
    it('enforces public auth and internal caller credentials', async () => {
      await request(app.getHttpServer()).get('/api/tables').expect(401);
      await request(app.getHttpServer())
        .get('/internal/tables/' + tableId)
        .expect(401);
      await request(app.getHttpServer())
        .get('/internal/tables/' + tableId)
        .set('X-Service-Name', 'order')
        .set('X-Service-Token', billingToken)
        .expect(401);
    });
    it('lets Order occupy and Billing release without a running User service', async () => {
      const orderId = randomUUID();
      await request(app.getHttpServer())
        .post('/internal/tables/' + tableId + '/occupy')
        .set('X-Service-Name', 'billing')
        .set('X-Service-Token', billingToken)
        .send({ orderId })
        .expect(403);
      const occupy = () =>
        request(app.getHttpServer())
          .post('/internal/tables/' + tableId + '/occupy')
          .set('X-Service-Name', 'order')
          .set('X-Service-Token', orderToken)
          .send({ orderId });
      const first = await occupy().expect(200);
      expect(first.body.data.currentOrderId).toBe(orderId);
      expect((await occupy().expect(200)).body).toEqual(first.body);
      const wrong = await request(app.getHttpServer())
        .post('/internal/tables/' + tableId + '/release')
        .set('X-Service-Name', 'billing')
        .set('X-Service-Token', billingToken)
        .send({ orderId: randomUUID() })
        .expect(200);
      expect(wrong.body.data.released).toBe(false);
      const released = await request(app.getHttpServer())
        .post('/internal/tables/' + tableId + '/release')
        .set('X-Service-Name', 'billing')
        .set('X-Service-Token', billingToken)
        .send({ orderId })
        .expect(200);
      expect(released.body).toEqual({
        data: { released: true, status: 'AVAILABLE', currentOrderId: null },
      });
    });
    it('publishes business paths and strict PATCH/internal security schemas', async () => {
      const response = await request(app.getHttpServer())
        .get('/docs-json')
        .expect(200);
      expect(Object.keys(response.body.paths)).toHaveLength(8);
      expect(
        response.body.paths['/api/tables/{id}'].patch.requestBody.content[
          'application/json'
        ].schema,
      ).toMatchObject({ minProperties: 1, additionalProperties: false });
      expect(
        response.body.paths['/internal/tables/{id}/occupy'].post.security,
      ).toEqual([{ serviceName: [], serviceToken: [] }]);
      expect(
        response.body.components.schemas.TableResponseDto.properties.capacity
          .type,
      ).toBe('integer');
      expect(response.body.paths['/health']).toBeDefined();
    });
  },
);
