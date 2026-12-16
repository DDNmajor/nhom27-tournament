import { useRef, useState, type ChangeEvent } from 'react';
import { api } from '../../../api/client';
import type { UploadResponse } from '../../../api/types';
import { Button, TextField } from '../../../components/ui';

// Owner: Huy (việc #26). Ô ảnh bìa trong TournamentForm: dán link, hoặc tải ảnh từ máy lên.

/** Phải khớp server/src/modules/images/image-type.ts. */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Ảnh đã tải lên web mình (khác link ảnh ở trang khác). */
export const isUploadedCover = (url: string) => /^\/api\/uploads\/[0-9a-f-]{36}$/.test(url);

interface CoverFieldProps {
  value: string;
  error?: string;
  onChange: (url: string) => void;
  /** Báo cho form khóa nút Lưu trong lúc ảnh đang tải lên. */
  onUploading: (uploading: boolean) => void;
}

export function CoverField({ value, error, onChange, onUploading }: CoverFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploaded = isUploadedCover(value);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // để chọn lại đúng file cũ vẫn chạy
    if (!file) return;
    setUploadError(null);
    if (!IMAGE_TYPES.includes(file.type)) {
      setUploadError('Chỉ nhận ảnh JPG, PNG hoặc WebP');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Ảnh lớn hơn 2 MB, hãy chọn ảnh nhỏ hơn');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    setUploading(true);
    onUploading(true);
    try {
      const { url } = await api<UploadResponse>('/uploads', { method: 'POST', body });
      onChange(url);
    } catch (err) {
      setUploadError(`Không tải được ảnh lên: ${(err as Error).message}`);
    } finally {
      setUploading(false);
      onUploading(false);
    }
  }

  return (
    <div className="tournament-form-cover-field">
      {uploaded ? (
        <span className="field-label">Ảnh bìa</span>
      ) : (
        <TextField
          label="Ảnh bìa"
          type="url"
          placeholder="https://..."
          hint="Không bắt buộc. Dán link ảnh, hoặc tải ảnh JPG, PNG, WebP lên (tối đa 2 MB)."
          value={value}
          error={error}
          onChange={(e) => {
            setUploadError(null);
            onChange(e.target.value);
          }}
        />
      )}
      <div className="tournament-form-cover-actions">
        <input
          ref={inputRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          hidden
          aria-label="Chọn ảnh bìa từ máy"
          onChange={handleFile}
        />
        <Button size="sm" loading={uploading} onClick={() => inputRef.current?.click()}>
          {uploaded ? 'Đổi ảnh' : 'Tải ảnh lên'}
        </Button>
        {uploaded && (
          <Button size="sm" variant="ghost" disabled={uploading} onClick={() => onChange('')}>
            Bỏ ảnh
          </Button>
        )}
      </div>
      {uploadError && (
        <p className="field-error" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
}
