import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser } from '../auth/decorators';
import { MAX_IMAGE_BYTES } from './image-type';
import { ImagesService } from './images.service';

// Owner: Huy (việc #26). Thư mục tên "images" vì .gitignore bỏ qua mọi thư mục "uploads".
@ApiTags('uploads')
@Controller('uploads')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  /** Tải một ảnh lên (multipart/form-data, khóa `file`), tối đa 2 MB. */
  @Post()
  @Auth()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiCreatedResponse({ description: '{ url }: đường dẫn để đặt vào coverUrl' })
  @ApiBadRequestResponse({ description: 'Thiếu file, hoặc không phải ảnh JPG, PNG, WebP' })
  @ApiPayloadTooLargeResponse({ description: 'Ảnh lớn hơn 2 MB' })
  create(@CurrentUser() user: AuthUser, @UploadedFile() file: { buffer: Buffer } | undefined) {
    return this.images.create(user.id, file?.buffer);
  }

  /** Nội dung ảnh, ai cũng xem được. Ảnh không bao giờ đổi nên trình duyệt được giữ bản lưu lâu. */
  @Get(':id')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiNotFoundResponse({ description: 'Không có ảnh này' })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const image = await this.images.findOne(id);
    return new StreamableFile(image.data, { type: image.mime, length: image.data.length });
  }
}
