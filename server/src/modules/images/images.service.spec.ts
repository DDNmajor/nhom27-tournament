import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { detectImageMime, isImagePath } from './image-type';
import type { Image } from './image.entity';
import { ImagesService } from './images.service';

const ID = '3f2b8c1e-5d4a-4f6b-9c7d-0a1b2c3d4e5f';
const pad = (bytes: number[]) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);
const png = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpeg = pad([0xff, 0xd8, 0xff, 0xe0]);
const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');

function setup() {
  const repo = {
    create: jest.fn((data: Partial<Image>) => data as Image),
    save: jest.fn(async (image: Image) => ({ ...image, id: ID })),
  };
  return { repo, service: new ImagesService(repo as unknown as Repository<Image>) };
}

describe('detectImageMime', () => {
  it('nhận đúng JPG, PNG, WebP theo nội dung file', () => {
    expect(detectImageMime(png)).toBe('image/png');
    expect(detectImageMime(jpeg)).toBe('image/jpeg');
    expect(detectImageMime(webp)).toBe('image/webp');
  });

  it('từ chối SVG, HTML, GIF, file rỗng', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    for (const text of [svg, '<!doctype html><script>', 'GIF89a0000000000', '']) {
      expect(detectImageMime(Buffer.from(text))).toBeNull();
    }
  });
});

describe('ImagesService.create', () => {
  it('lưu ảnh với loại đọc từ nội dung, trả đường dẫn dùng được làm coverUrl', async () => {
    const { service, repo } = setup();
    const { url } = await service.create(5, png);
    expect(repo.create).toHaveBeenCalledWith({ ownerId: 5, mime: 'image/png', data: png });
    expect(url).toBe(`/api/uploads/${ID}`);
    expect(isImagePath(url)).toBe(true);
  });

  it('thiếu file hoặc không phải ảnh → 400, không lưu', async () => {
    const { service, repo } = setup();
    for (const data of [undefined, Buffer.from('không phải ảnh đâu nhé')]) {
      await expect(service.create(5, data)).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(repo.save).not.toHaveBeenCalled();
  });
});
