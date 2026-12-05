import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TournamentFormat } from '../tournament.entity';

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
