import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { AuthorizeUseCase } from '../../src/application/use-cases/authorize.use-case';
import { configureApplication } from '../../src/create-application';
import { HttpUserAuthGateway } from '../../src/infrastructure/gateways/http-user-auth.gateway';
import { JwtAccessToken } from '../../src/infrastructure/security/jwt-access-token';
import { ServiceCredentials } from '../../src/infrastructure/security/service-credentials';
import {
  Callers,
  Roles,
} from '../../src/presentation/decorators/access.decorator';
import { ServiceAuthGuard } from '../../src/presentation/guards/service-auth.guard';
import { UserAuthGuard } from '../../src/presentation/guards/user-auth.guard';

// Test-only probes exercise the real auth adapters; no fake User service or auth bypass.
@Controller('__test/auth')
class AuthController {
  @Get('user') @Roles('MANAGER') @UseGuards(UserAuthGuard) user() {
    return { data: true };
  }
  @Get('order') @Callers('order') @UseGuards(ServiceAuthGuard) order() {
    return { data: true };
  }
}
describe('HTTP authentication boundary with real credentials and RSA', () => {
  let app: INestApplication;
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthorizeUseCase,
          useValue: new AuthorizeUseCase(
            new JwtAccessToken(keys.publicKey),
            new HttpUserAuthGateway('http://127.0.0.1:1', 'test-outgoing', 50),
            new ServiceCredentials({
              order: 'test-order',
              billing: 'test-billing',
            }),
          ),
        },
        UserAuthGuard,
        ServiceAuthGuard,
      ],
    }).compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('rejects missing or invalid JWT', async () => {
    for (const header of ['', 'Bearer invalid', 'Basic abc']) {
      const response = await request(app.getHttpServer())
        .get('/__test/auth/user')
        .set('Authorization', header)
        .expect(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
  });
  it('fails closed when User is unavailable after successful JWT verification', async () => {
    const token = sign({ sub: randomUUID() }, keys.privateKey, {
      algorithm: 'RS256',
      issuer: 'csms-user-service',
      audience: 'csms-api',
      expiresIn: 1800,
    });
    const response = await request(app.getHttpServer())
      .get('/__test/auth/user')
      .set('Authorization', 'Bearer ' + token)
      .expect(503);
    expect(response.body.error).toEqual({
      code: 'DEPENDENCY_UNAVAILABLE',
      message: 'dependency unavailable',
      details: null,
    });
  });
  it('rejects missing and mismatched service credentials', async () => {
    await request(app.getHttpServer()).get('/__test/auth/order').expect(401);
    await request(app.getHttpServer())
      .get('/__test/auth/order')
      .set('X-Service-Name', 'order')
      .set('X-Service-Token', 'test-billing')
      .expect(401);
  });
  it('rejects a valid caller outside the endpoint allowlist', async () => {
    const response = await request(app.getHttpServer())
      .get('/__test/auth/order')
      .set('X-Service-Name', 'billing')
      .set('X-Service-Token', 'test-billing')
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
  it('accepts the exact authorized caller/token', async () => {
    await request(app.getHttpServer())
      .get('/__test/auth/order')
      .set('X-Service-Name', 'order')
      .set('X-Service-Token', 'test-order')
      .expect(200, { data: true });
  });
});
