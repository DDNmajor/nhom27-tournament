/** Dung lượng tối đa một ảnh tải lên: 2 MB. Client cũng kiểm tra trước (CoverField.tsx). */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Nhận loại ảnh từ các byte đầu file, không tin đuôi file hay Content-Type do client khai. Không
 * nhận SVG vì SVG chứa được mã JavaScript. Không phải ảnh thì trả null.
 */
export function detectImageMime(data: Buffer): ImageMime | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(PNG_SIGNATURE)) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

/** Đường dẫn công khai của ảnh đã tải lên; lưu thẳng vào coverUrl. */
export const imagePath = (id: string) => `/api/uploads/${id}`;

/** coverUrl có phải là ảnh tải lên web mình không (khác link ảnh ở trang khác). */
export const isImagePath = (value: unknown): boolean =>
  typeof value === 'string' &&
  /^\/api\/uploads\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
