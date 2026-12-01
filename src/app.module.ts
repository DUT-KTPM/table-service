import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createDatabaseOptions } from './infrastructure/config/database.config';
import { validateEnvironment } from './infrastructure/config/environment';
import { SERVICE_NAME } from './infrastructure/config/service.config';
import { HealthController } from './presentation/controllers/health.controller';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { TablesUseCase } from './application/use-cases/tables.use-case';
import { AuthorizeUseCase } from './application/use-cases/authorize.use-case';
import { PostgresTableRepository } from './infrastructure/persistence/repositories/postgres-table.repository';
import { TableOrmEntity } from './infrastructure/persistence/entities/table.orm-entity';
import { securityConfig } from './infrastructure/config/security.config';
import { JwtAccessToken } from './infrastructure/security/jwt-access-token';
import { ServiceCredentials } from './infrastructure/security/service-credentials';
import { HttpUserAuthGateway } from './infrastructure/gateways/http-user-auth.gateway';
import { TablesController } from './presentation/controllers/tables.controller';
import { InternalTablesController } from './presentation/controllers/internal-tables.controller';
import { UserAuthGuard } from './presentation/guards/user-auth.guard';
import { ServiceAuthGuard } from './presentation/guards/service-auth.guard';

@Module({})
export class AppModule {
  static async register(): Promise<DynamicModule> {
    const config = await ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnvironment,
    });
    const environment = validateEnvironment(process.env);
    const security = environment.DATABASE_ENABLED
      ? securityConfig(process.env)
      : undefined;
    return {
      module: AppModule,
      imports: [
        config,
        ...(environment.DATABASE_ENABLED
          ? [
              TypeOrmModule.forRootAsync({
                inject: [ConfigService],
                useFactory: (settings: ConfigService) => ({
                  ...createDatabaseOptions(
                    settings.get<string>('DATABASE_URL'),
                  ),
                  entities: [TableOrmEntity],
                  retryAttempts: 1,
                  verboseRetryLog: false,
                }),
              }),
            ]
          : []),
      ],
      controllers: [
        HealthController,
        ...(security ? [TablesController, InternalTablesController] : []),
      ],
      providers: [
        { provide: 'SERVICE_NAME', useValue: SERVICE_NAME },
        ...(security
          ? [
              {
                provide: TablesUseCase,
                inject: [DataSource],
                useFactory: (source: DataSource) =>
                  new TablesUseCase(
                    new PostgresTableRepository(source),
                    randomUUID,
                    () => new Date(),
                  ),
              },
              {
                provide: AuthorizeUseCase,
                useFactory: () =>
                  new AuthorizeUseCase(
                    new JwtAccessToken(security.publicKey),
                    new HttpUserAuthGateway(
                      security.userServiceUrl,
                      security.userServiceToken,
                      security.timeoutMs,
                    ),
                    new ServiceCredentials(security.callers),
                  ),
              },
              UserAuthGuard,
              ServiceAuthGuard,
            ]
          : []),
      ],
    };
  }
}
