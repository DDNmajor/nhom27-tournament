import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** PATCH /users/me. Khóa nào không gửi thì giữ nguyên. */
export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'Pekora Main', maxLength: 64 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Tên hiển thị không được để trống' })
  @MaxLength(64, { message: 'Tên hiển thị tối đa 64 ký tự' })
  displayName?: string;

  /** Gửi chuỗi rỗng hoặc null để xóa nhân vật chính. */
  @ApiPropertyOptional({ example: 'Pekora', maxLength: 64, nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsString()
  @MaxLength(64, { message: 'Nhân vật chính tối đa 64 ký tự' })
  mainCharacter?: string | null;
}

/** PATCH /users/me/password. */
export class ChangePasswordDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập mật khẩu hiện tại' })
  currentPassword: string;

  /** bcrypt chỉ dùng 72 byte đầu, nên chặn mật khẩu dài hơn (giống RegisterDto). */
  @ApiProperty({ example: '654321', minLength: 6, maxLength: 72 })
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mới cần ít nhất 6 ký tự' })
  @MaxLength(72, { message: 'Mật khẩu mới tối đa 72 ký tự' })
  newPassword: string;
}
