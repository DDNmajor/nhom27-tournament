import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/pagination.dto';
import { TournamentFormat, TournamentStatus } from '../tournament.entity';

/** Trạng thái lọc được ở danh sách công khai: mọi trạng thái trừ bản nháp. */
export const PUBLIC_TOURNAMENT_STATUSES = Object.values(TournamentStatus).filter(
  (status) => status !== TournamentStatus.Draft,
);

/** Cắt khoảng trắng; chuỗi rỗng coi như không lọc, để `?q=&status=` không bị lỗi 400. */
const emptyToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

/**
 * GET /tournaments: phân trang (page, limit) cùng tìm và lọc. Khóa nào bỏ trống thì không lọc theo
 * khóa đó. Giải nháp luôn bị ẩn; ban tổ chức tìm lại giải nháp của mình ở GET /me/tournaments.
 * Bản sao phía client: TournamentQuery trong client/src/api/types.ts.
 */
export class TournamentQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Tìm trong tên giải và tên game, không phân biệt hoa thường',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(120, { message: 'Từ khóa tìm kiếm tối đa 120 ký tự' })
  q?: string;

  @ApiPropertyOptional({ example: 'Street Fighter 6', description: 'Đúng tên game' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(64, { message: 'Tên game tối đa 64 ký tự' })
  game?: string;

  @ApiPropertyOptional({
    enum: PUBLIC_TOURNAMENT_STATUSES,
    description: 'Không nhận draft: giải nháp không hiện công khai',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(PUBLIC_TOURNAMENT_STATUSES, {
    message: `status phải là một trong: ${PUBLIC_TOURNAMENT_STATUSES.join(', ')}`,
  })
  status?: TournamentStatus;

  @ApiPropertyOptional({ enum: TournamentFormat })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEnum(TournamentFormat, {
    message: `format phải là một trong: ${Object.values(TournamentFormat).join(', ')}`,
  })
  format?: TournamentFormat;
}
