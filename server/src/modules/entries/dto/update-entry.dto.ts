import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, Min, ValidateIf } from 'class-validator';
import { EntryStatus } from '../entry.entity';

// Owner: Lợi (việc #14).

/** Không gửi thì giữ nguyên; gửi null thì báo 400. */
const OptionalNotNull = () => ValidateIf((_object, value) => value !== undefined);

/**
 * PATCH /entries/:id (ban tổ chức). Gửi khóa nào đổi khóa đó, gửi được nhiều khóa một lúc.
 */
export class UpdateEntryDto {
  @ApiPropertyOptional({ enum: EntryStatus, description: 'Duyệt (approved), loại (rejected)…' })
  @OptionalNotNull()
  @IsEnum(EntryStatus)
  status?: EntryStatus;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    description:
      'Hạt giống, 1 là mạnh nhất; null = bỏ hạt giống. Hạt giống đang thuộc người khác thì hai người đổi chỗ cho nhau.',
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsInt()
  @Min(1)
  seed?: number | null;

  @ApiPropertyOptional({
    description: 'Check-in thay người chơi (true) hoặc hủy check-in (false).',
  })
  @OptionalNotNull()
  @IsBoolean()
  checkedIn?: boolean;
}
