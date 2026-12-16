import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { detectImageMime, imagePath } from './image-type';
import { Image } from './image.entity';

// Owner: Huy (việc #26).
@Injectable()
export class ImagesService {
  constructor(@InjectRepository(Image) private readonly images: Repository<Image>) {}

  /** Lưu ảnh, trả đường dẫn để client đặt vào coverUrl. */
  async create(ownerId: number, data: Buffer | undefined): Promise<{ url: string }> {
    if (!data) throw new BadRequestException('Chưa chọn ảnh');
    const mime = detectImageMime(data);
    if (!mime) throw new BadRequestException('Chỉ nhận ảnh JPG, PNG hoặc WebP');
    const image = await this.images.save(this.images.create({ ownerId, mime, data }));
    return { url: imagePath(image.id) };
  }

  async findOne(id: string): Promise<Image> {
    const image = await this.images.findOneBy({ id });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    return image;
  }
}
