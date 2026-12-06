import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LoginDto {
  @ApiProperty({ example: 'p01@demo.test' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập mật khẩu' })
  password: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'p01@demo.test' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(191)
  email: string;

  /** bcrypt chỉ dùng 72 byte đầu, nên chặn mật khẩu dài hơn. */
  @ApiProperty({ example: '123456', minLength: 6, maxLength: 72 })
  @IsString()
  @MinLength(6, { message: 'Mật khẩu cần ít nhất 6 ký tự' })
  @MaxLength(72, { message: 'Mật khẩu tối đa 72 ký tự' })
  password: string;

  @ApiProperty({ example: 'Pekora Main' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên hiển thị' })
  @MaxLength(64)
  displayName: string;

  @ApiPropertyOptional({ example: 'Pekora' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  mainCharacter?: string;
}
