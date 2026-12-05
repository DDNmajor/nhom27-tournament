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
  ValidateNested,
} from 'class-validator';
import { BEST_OF_VALUES, type BestOf } from '../best-of';
import { TournamentFormat } from '../tournament.entity';

const BEST_OF_OPTIONS = [...BEST_OF_VALUES];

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rules?: string;

  @ApiPropertyOptional({ enum: TournamentFormat, default: TournamentFormat.SingleElimination })
  @IsOptional()
  @IsEnum(TournamentFormat)
  format?: TournamentFormat;

  @ApiPropertyOptional({ default: 16, minimum: 2, maximum: 256 })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(256)
  maxParticipants?: number;

  @ApiPropertyOptional({ default: false, description: 'Bật: lượt đăng ký chờ ban tổ chức duyệt' })
  @IsOptional()
  @IsBoolean()
  requireApproval?: boolean;

  @ApiPropertyOptional({
    enum: BEST_OF_OPTIONS,
    default: 3,
    description: 'Số ván mỗi trận cho cả giải',
  })
  @IsOptional()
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  coverUrl?: string;

  @ApiPropertyOptional({ example: '2026-12-20T12:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  registrationEndsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  checkInStartsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startsAt?: string;
}
