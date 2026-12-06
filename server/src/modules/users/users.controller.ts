import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';

// Owner: Huy.
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // TODO(Huy, #19): @Patch('me') @Auth() và @Patch('me/password') @Auth().
  // Đặt TRƯỚC route ':id' khi thêm @Get('me') để 'me' không bị hiểu là id.

  /** Hồ sơ công khai, ai cũng xem được. Dạng PublicProfile (user.types.ts). */
  @Get(':id')
  @ApiOkResponse({
    description: 'PublicProfile: { id, displayName, mainCharacter, tournaments[], organized[] }',
  })
  profile(@Param('id', ParseIntPipe) id: number) {
    return this.users.getPublicProfile(id);
  }
}
