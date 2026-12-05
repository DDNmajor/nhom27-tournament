import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const databaseConfig = (config: ConfigService): TypeOrmModuleOptions => {
  const host = config.get<string>('DB_HOST', 'localhost');
  const useSsl = config.get('DB_SSL', 'false') === 'true';
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);

  return {
    type: 'mysql',
    host,
    port: Number(config.get('DB_PORT', 3307)),
    username: config.get('DB_USER', 'tournament'),
    password: config.get('DB_PASSWORD', 'tournament'),
    database: config.get('DB_NAME', 'tournament'),
    charset: 'utf8mb4',
    timezone: 'Z',
    // CSDL trên cloud (Aiven...) thì bật DB_SSL=true.
    ssl: useSsl ? { rejectUnauthorized: true } : undefined,
    extra: {
      // MySQL 8.4 dùng caching_sha2_password; không có TLS thì driver phải xin khóa RSA
      // của server. Chỉ cho phép khi CSDL nằm ngay trên máy (Docker), không đi qua mạng.
      allowPublicKeyRetrieval: isLocal && !useSsl,
    },
    // Mỗi module tự đăng ký entity của mình bằng TypeOrmModule.forFeature([...]).
    autoLoadEntities: true,
    // Chỉ bật khi dev. Khi triển khai thật thì tắt và dùng migration.
    synchronize: config.get('DB_SYNC', 'false') === 'true',
  };
};
