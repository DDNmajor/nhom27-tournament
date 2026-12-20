import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from './app.module';

/** Bản build của client (npm run build). Có thì server phục vụ luôn giao diện ở cùng cổng. */
const CLIENT_DIST = join(__dirname, '..', '..', 'client', 'dist');

/**
 * Khi triển khai (Render) chỉ chạy một dịch vụ: server trả cả API lẫn giao diện, nên client vẫn gọi
 * "/api" và "/socket.io" cùng địa chỉ như lúc dev (không cần CORS, không cần đổi URL). Đường dẫn
 * khác "/api", "/socket.io" mà không phải file tĩnh thì trả index.html để React Router xử lý.
 */
function serveClient(app: NestExpressApplication) {
  const index = join(CLIENT_DIST, 'index.html');
  if (!existsSync(index)) return false;
  app.useStaticAssets(CLIENT_DIST, { index: false, maxAge: '1h' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const isApi = req.path.startsWith('/api') || req.path.startsWith('/socket.io');
    // Đường dẫn có đuôi file (.js, .png…) mà không có thật thì để 404, không trả trang HTML.
    const isFile = /\.[a-z0-9]+$/i.test(req.path);
    if (req.method !== 'GET' || isApi || isFile) return next();
    // index.html không cache để bản mới có hiệu lực ngay sau mỗi lần triển khai.
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  return true;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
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
  const withClient = serveClient(app);

  // API_PORT khi dev (trong .env); PORT do nền tảng triển khai (Render...) cấp.
  const port = Number(config.get('API_PORT') ?? config.get('PORT') ?? 4000);
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api · Swagger: http://localhost:${port}/api/docs`);
  if (withClient) Logger.log(`Giao diện (bản build): http://localhost:${port}`);
}

void bootstrap();
