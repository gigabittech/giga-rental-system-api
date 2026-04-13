import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { GlobalValidationPipe } from './common/pipes/validation.pipe';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const appName = configService.get<string>(
    'app.name',
    'Giga Rental System API',
  );
  const port = configService.get<number>('app.port', 8000);
  const apiPrefix = configService.get<string>('app.apiPrefix', 'api/v1');
  const frontendUrl = configService.get<string>(
    'app.frontendUrl',
    'http://localhost:3000',
  );

  // Global Prefix
  app.setGlobalPrefix(apiPrefix);

  // Global Validation Pipe
  app.useGlobalPipes(GlobalValidationPipe);

  // CORS
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
  });

  // Swagger Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle(appName)
    .setDescription(
      'Multi-tenant SaaS platform for equipment rental businesses',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  const swaggerPath = configService.get<string>('app.swaggerPath', 'api/docs');
  SwaggerModule.setup(swaggerPath, app, document);

  await app.listen(port);

  logger.log(`${appName} is running on: http://localhost:${port}/${apiPrefix}`);
  logger.log(
    `Swagger documentation available at: http://localhost:${port}/${swaggerPath}`,
  );
}

bootstrap();
