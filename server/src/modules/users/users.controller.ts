import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser } from '../auth/decorators';
import { ChangePasswordDto, UpdateMeDto } from './dto/update-me.dto';
import { UsersService } from './users.service';

// Owner: Huy.
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Các route 'me' đặt TRƯỚC route ':id' để 'me' không bị hiểu là id.

  /** Sửa tên hiển thị, nhân vật chính của chính mình. Trả về PublicUser giống GET /auth/me. */
  @Patch('me')
  @Auth()
  @ApiOkResponse({ description: 'PublicUser: { id, email, displayName, role, mainCharacter }' })
  @ApiBadRequestResponse({ description: 'Dữ liệu không hợp lệ' })
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    return this.users.updateMe(user.id, dto);
  }

  /** Đổi mật khẩu. Token đang dùng vẫn còn hiệu lực. */
  @Patch('me/password')
  @Auth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Đã đổi mật khẩu' })
  @ApiBadRequestResponse({ description: 'Sai mật khẩu hiện tại hoặc mật khẩu mới không hợp lệ' })
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.users.changePassword(user.id, dto);
  }

  /** Hồ sơ công khai, ai cũng xem được. Dạng PublicProfile (user.types.ts). */
  @Get(':id')
  @ApiOkResponse({
    description: 'PublicProfile: { id, displayName, mainCharacter, tournaments[], organized[] }',
  })
  profile(@Param('id', ParseIntPipe) id: number) {
    return this.users.getPublicProfile(id);
  }
}
