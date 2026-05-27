import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger, ValidationPipe, ValidationPipeOptions } from '@nestjs/common';
import { GetCorsConfig, getSwaggerConfig } from './core/config/cors.config';
import { GrpcExceptionFilter } from './shared/filters/grpc-exception.filter';

export function getValidationPipeConfig(): ValidationPipeOptions {
  return {
    transform: true,
    whitelist: true,
  };
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = app.get(ConfigService);
  const logger = new Logger();

  app.useGlobalPipes(new ValidationPipe(getValidationPipeConfig()));

  app.useGlobalFilters(new GrpcExceptionFilter());

  app.enableCors(GetCorsConfig(config));

  getSwaggerConfig(app);

  const port = config.getOrThrow<number>('HTTP_PORT');
  const host = config.getOrThrow<string>('HTTP_HOST');

  await app.listen(port);

  logger.log(`🚀 Gateway started: ${host}`);
  logger.log(`📚 Swagger: ${host}/docs`);
}
bootstrap();
