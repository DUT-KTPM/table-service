import { Body, Controller, INestApplication, Patch } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApplication } from '../../src/create-application';
import { UpdateTableDto } from '../../src/presentation/dto/requests/update-table.dto';
import { NonemptyBodyPipe } from '../../src/presentation/pipes/nonempty-body.pipe';
@Controller('__test/table-dto')
class DtoController {
  @Patch() update(@Body(new NonemptyBodyPipe()) input: UpdateTableDto) {
    return { data: input };
  }
}
describe('actual table PATCH validation pipeline', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [DtoController],
    }).compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it.each([
    {},
    { name: null },
    { capacity: null },
    { capacity: '4' },
    { capacity: 0 },
    { capacity: 1.5 },
    { name: '' },
    { status: 'AVAILABLE' },
    { currentOrderId: 'bad' },
    { name: 'ok', extra: true },
  ])('rejects %j', async (body) => {
    const response = await request(app.getHttpServer())
      .patch('/__test/table-dto')
      .send(body)
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
  it.each([
    { name: 'Bàn 01' },
    { capacity: 4 },
    { name: 'Bàn 02', capacity: 2 },
  ])('accepts %j', async (body) => {
    const response = await request(app.getHttpServer())
      .patch('/__test/table-dto')
      .send(body)
      .expect(200);
    expect(response.body).toEqual({ data: body });
  });
});
