import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// Owner: Lợi (việc #14).

/** Số thành viên tối đa ghi kèm một đội. */
export const MAX_TEAM_MEMBERS = 10;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

/**
 * POST /tournaments/:id/entries. Đăng ký cá nhân: gửi thân rỗng `{}`.
 * Đăng ký theo đội: gửi `teamName`, có thể kèm `teamMembers` (tên các thành viên, chỉ là chữ).
 */
export class RegisterEntryDto {
  @ApiPropertyOptional({ maxLength: 64, description: 'Tên đội. Bỏ trống = đăng ký cá nhân.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Tên đội không được để trống' })
  @MaxLength(64)
  teamName?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: MAX_TEAM_MEMBERS,
    description: 'Tên các thành viên trong đội. Chỉ gửi khi có teamName.',
  })
  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_TEAM_MEMBERS)
  @IsString({ each: true })
  @IsNotEmpty({ each: true, message: 'Tên thành viên không được để trống' })
  @MaxLength(64, { each: true })
  teamMembers?: string[];
}
