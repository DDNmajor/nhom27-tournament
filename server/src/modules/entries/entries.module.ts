import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Entry } from './entry.entity';

// Owner: Dũng (tuần 2).
// TODO: POST /tournaments/:id/entries (đăng ký), PATCH .../entries/:entryId (duyệt / loại),
// POST /tournaments/:id/check-in, GET /tournaments/:id/entries.
@Module({
  imports: [TypeOrmModule.forFeature([Entry])],
  exports: [TypeOrmModule],
})
export class EntriesModule {}
