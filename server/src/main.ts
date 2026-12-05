import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get('CLIENT_ORIGIN', 'http://localhost:5173') });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // bỏ field không khai báo trong DTO
      forbidNonWhitelisted: true,
      transform: true, // chuyển query string sang number/boolean theo DTO
    }),
  );

  const swagger = new DocumentBuilder()
    .setTitle('Nhóm 27 – Tournament API')
    .setDescription('API tổ chức giải đấu game')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, swagger));

  // API_PORT khi dev (trong .env); PORT do nền tảng triển khai (Render...) cấp.
  const port = Number(config.get('API_PORT') ?? config.get('PORT') ?? 4000);
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api · Swagger: http://localhost:${port}/api/docs`);
}

void bootstrap();
