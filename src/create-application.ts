import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { SERVICE_NAME } from './infrastructure/config/service.config';
import { GlobalExceptionFilter } from './presentation/filters/global-exception.filter';

// Composition root: these technical adapters do not belong in Domain/Application.
export function configureApplication(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  const settings = new DocumentBuilder()
    .setTitle(SERVICE_NAME)
    .setDescription(
      'Table management. Business routes are enabled when DATABASE_ENABLED=true. Internal routes must stay on the private network.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-Service-Name' },
      'serviceName',
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-Service-Token' },
      'serviceToken',
    )
    .build();
  const document = SwaggerModule.createDocument(app, settings);
  for (const schema of Object.values(document.components?.schemas ?? {})) {
    if ('type' in schema && schema.type === 'object')
      schema.additionalProperties = false;
  }
  SwaggerModule.setup('docs', app, document);
}

export async function createApplication(): Promise<INestApplication> {
  const app = await NestFactory.create(await AppModule.register(), {
    logger: false,
    abortOnError: false,
  });
  configureApplication(app);
  app.enableShutdownHooks();
  return app;
}
