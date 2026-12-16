import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { isImagePath } from '../../images/image-type';
import { BEST_OF_VALUES, type BestOf } from '../best-of';
import { TournamentFormat } from '../tournament.entity';

const BEST_OF_OPTIONS = [...BEST_OF_VALUES];

/**
 * Không gửi thì server dùng mặc định; gửi null thì báo 400. Dùng cho cột có mặc định nhưng không được
 * trống: @IsOptional() cho null lọt qua, tới lúc lưu mới lỗi 500.
 */
const OptionalNotNull = () => ValidateIf((_object, value) => value !== undefined);

/** Số ván riêng cho vòng đặc biệt. Khóa hợp lệ tùy thể thức (xem OVERRIDE_KEYS_BY_FORMAT). */
export class BestOfOverridesDto {
  @ApiPropertyOptional({ enum: BEST_OF_OPTIONS, description: 'Loại trực tiếp: bán kết' })
  @IsOptional()
  @IsIn(BEST_OF_OPTIONS)
  semiFinal?: BestOf;

  @ApiPropertyOptional({ enum: BEST_OF_OPTIONS, description: 'Loại trực tiếp: chung kết' })
  @IsOptional()
  @IsIn(BEST_OF_OPTIONS)
  final?: BestOf;

  @ApiPropertyOptional({
    enum: BEST_OF_OPTIONS,
    description: 'Nhánh thắng/thua: chung kết nhánh thắng',
  })
  @IsOptional()
  @IsIn(BEST_OF_OPTIONS)
  winnersFinal?: BestOf;

  @ApiPropertyOptional({
    enum: BEST_OF_OPTIONS,
    description: 'Nhánh thắng/thua: chung kết nhánh thua',
  })
  @IsOptional()
  @IsIn(BEST_OF_OPTIONS)
  losersFinal?: BestOf;

  @ApiPropertyOptional({ enum: BEST_OF_OPTIONS, description: 'Nhánh thắng/thua: chung kết tổng' })
  @IsOptional()
  @IsIn(BEST_OF_OPTIONS)
  grandFinal?: BestOf;
}

/** Thân của POST /tournaments. null chỉ dùng cho ô được để trống (giới thiệu, luật, ảnh bìa, ngày giờ). */
export class CreateTournamentDto {
  @ApiProperty({ example: 'Weekly #1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'Idol Showdown' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  game: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  rules?: string | null;

  @ApiPropertyOptional({ enum: TournamentFormat, default: TournamentFormat.SingleElimination })
  @OptionalNotNull()
  @IsEnum(TournamentFormat)
  format?: TournamentFormat;

  @ApiPropertyOptional({ default: 16, minimum: 2, maximum: 256 })
  @OptionalNotNull()
  @IsInt()
  @Min(2)
  @Max(256)
  maxParticipants?: number;

  @ApiPropertyOptional({ default: false, description: 'Bật: lượt đăng ký chờ ban tổ chức duyệt' })
  @OptionalNotNull()
  @IsBoolean()
  requireApproval?: boolean;

  @ApiPropertyOptional({
    enum: BEST_OF_OPTIONS,
    default: 3,
    description: 'Số ván mỗi trận cho cả giải',
  })
  @OptionalNotNull()
  @IsIn(BEST_OF_OPTIONS)
  bestOf?: BestOf;

  @ApiPropertyOptional({
    type: BestOfOverridesDto,
    nullable: true,
    description: 'Bỏ trống hoặc null = không chỉnh riêng vòng đặc biệt',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => BestOfOverridesDto)
  bestOfOverrides?: BestOfOverridesDto | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Link ảnh, hoặc đường dẫn /api/uploads/<id> trả về từ POST /uploads',
  })
  @IsOptional()
  @ValidateIf((dto: { coverUrl?: unknown }) => !isImagePath(dto.coverUrl))
  @IsUrl()
  coverUrl?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '2026-12-20T12:00:00.000Z',
    description: 'Ngày giờ ISO 8601 theo UTC. Các mốc: hết hạn đăng ký ≤ mở check-in ≤ bắt đầu',
  })
  @IsOptional()
  @IsDateString()
  registrationEndsAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  checkInStartsAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  startsAt?: string | null;
}
