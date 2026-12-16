import { useState, type FormEvent } from 'react';
import type {
  BestOf,
  BestOfOverrides,
  CreateTournamentInput,
  Tournament,
  TournamentFormat,
} from '../../../api/types';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from '../../../components/ui';
import { bestOfLabel, formatLabel } from '../../../lib/labels';
import { CoverField, isUploadedCover } from './CoverField';
import './TournamentForm.css';

// Owner: Lợi (việc #10). Form thông tin giải: trang Tạo giải dùng để tạo, trang Thiết lập truyền
// `initial` để sửa. Ô ngày giờ nhập theo giờ máy người dùng, gửi lên server dạng ISO 8601 (UTC).

const BEST_OF_VALUES: BestOf[] = [1, 3, 5, 7];

/** Các khóa server không cho đổi khi giải đã bắt đầu (docs/tournaments.md). */
const STRUCTURE_KEYS = ['format', 'bestOf', 'bestOfOverrides', 'maxParticipants'] as const;

/**
 * Vòng chỉnh được số ván riêng theo từng thể thức. Phải khớp OVERRIDE_KEYS_BY_FORMAT ở
 * server/src/modules/tournaments/best-of.ts. Vòng bảng không có vòng đặc biệt nên ẩn ô tick.
 */
const SPECIAL_ROUNDS: Record<TournamentFormat, { key: keyof BestOfOverrides; label: string }[]> = {
  single_elimination: [
    { key: 'semiFinal', label: 'Bán kết' },
    { key: 'final', label: 'Chung kết' },
  ],
  double_elimination: [
    { key: 'winnersFinal', label: 'Chung kết nhánh thắng' },
    { key: 'losersFinal', label: 'Chung kết nhánh thua' },
    { key: 'grandFinal', label: 'Chung kết tổng' },
  ],
  round_robin: [],
};

const formatOptions = (Object.keys(formatLabel) as TournamentFormat[]).map((value) => ({
  value,
  label: formatLabel[value],
}));
const bestOfOptions = BEST_OF_VALUES.map((value) => ({ value, label: bestOfLabel(value) }));

interface FormValues {
  name: string;
  game: string;
  description: string;
  rules: string;
  coverUrl: string;
  format: TournamentFormat;
  bestOf: BestOf;
  /** Ô tick "Chỉnh riêng vòng đặc biệt". */
  customRounds: boolean;
  overrides: BestOfOverrides;
  /** Để dạng chữ cho ô nhập số, đổi sang số khi gửi. */
  maxParticipants: string;
  requireApproval: boolean;
  /** Giá trị ô datetime-local, ví dụ "2026-12-20T19:30", theo giờ máy người dùng. */
  registrationEndsAt: string;
  checkInStartsAt: string;
  startsAt: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

/** ISO 8601 → giá trị ô datetime-local theo giờ máy người dùng. */
function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Giá trị ô datetime-local (giờ máy người dùng) → ISO 8601 theo UTC; ô trống → null. */
function localInputToIso(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

/**
 * Lỗi của link ảnh bìa, undefined = hợp lệ. Theo quy tắc @IsUrl() của server (tên miền phải có
 * đuôi như .com, hoặc là địa chỉ IP) để form báo trước bằng tiếng Việt, khỏi chờ server từ chối.
 */
function coverUrlError(text: string): string | undefined {
  if (isUploadedCover(text)) return undefined;
  if (/[\s<>]/.test(text)) return 'Link ảnh không được có dấu cách hoặc ký tự < >';
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return 'Link ảnh phải bắt đầu bằng http:// hoặc https://';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'Link ảnh phải bắt đầu bằng http:// hoặc https://';
  }
  const host = url.hostname;
  const isIp = host.startsWith('[') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  const hasTld = !host.includes('_') && /\.([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host);
  if (!isIp && !hasTld)
    return 'Link ảnh phải có tên miền đầy đủ, ví dụ https://example.com/anh.png';
  return undefined;
}

function initialValues(tournament?: Tournament): FormValues {
  const overrides = tournament?.bestOfOverrides ?? {};
  return {
    name: tournament?.name ?? '',
    game: tournament?.game ?? '',
    description: tournament?.description ?? '',
    rules: tournament?.rules ?? '',
    coverUrl: tournament?.coverUrl ?? '',
    format: tournament?.format ?? 'single_elimination',
    bestOf: tournament?.bestOf ?? 3,
    customRounds: Object.keys(overrides).length > 0,
    overrides,
    maxParticipants: String(tournament?.maxParticipants ?? 16),
    requireApproval: tournament?.requireApproval ?? false,
    registrationEndsAt: isoToLocalInput(tournament?.registrationEndsAt ?? null),
    checkInStartsAt: isoToLocalInput(tournament?.checkInStartsAt ?? null),
    startsAt: isoToLocalInput(tournament?.startsAt ?? null),
  };
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.name.trim()) errors.name = 'Nhập tên giải';
  if (!values.game.trim()) errors.game = 'Nhập tên game';
  const coverUrl = values.coverUrl.trim();
  const coverError = coverUrl ? coverUrlError(coverUrl) : undefined;
  if (coverError) errors.coverUrl = coverError;
  const max = Number(values.maxParticipants);
  if (!Number.isInteger(max) || max < 2 || max > 256) {
    errors.maxParticipants = 'Nhập số nguyên từ 2 đến 256';
  }

  const time = (value: string) => (value ? new Date(value).getTime() : null);
  const registrationEnds = time(values.registrationEndsAt);
  const checkIn = time(values.checkInStartsAt);
  const start = time(values.startsAt);
  if (registrationEnds !== null && checkIn !== null && checkIn < registrationEnds) {
    errors.checkInStartsAt = 'Check-in phải mở sau khi hết hạn đăng ký';
  }
  if (start !== null && checkIn !== null && start < checkIn) {
    errors.startsAt = 'Giờ bắt đầu phải sau giờ mở check-in';
  } else if (start !== null && registrationEnds !== null && start < registrationEnds) {
    errors.startsAt = 'Giờ bắt đầu phải sau hạn đăng ký';
  }
  return errors;
}

/**
 * Giá trị form → thân request. Ô trống gửi null. Vòng đặc biệt chỉ gửi những vòng chọn khác số ván
 * chung (chọn trùng thì vòng đó đi theo số ván chung), không còn vòng nào thì gửi null.
 */
function toInput(values: FormValues): CreateTournamentInput {
  const overrides: BestOfOverrides = {};
  if (values.customRounds) {
    for (const { key } of SPECIAL_ROUNDS[values.format]) {
      const bestOf = values.overrides[key];
      if (bestOf !== undefined && bestOf !== values.bestOf) overrides[key] = bestOf;
    }
  }
  const blankToNull = (text: string) => text.trim() || null;
  return {
    name: values.name.trim(),
    game: values.game.trim(),
    description: blankToNull(values.description),
    rules: blankToNull(values.rules),
    coverUrl: blankToNull(values.coverUrl),
    format: values.format,
    bestOf: values.bestOf,
    bestOfOverrides: Object.keys(overrides).length > 0 ? overrides : null,
    maxParticipants: Number(values.maxParticipants),
    requireApproval: values.requireApproval,
    registrationEndsAt: localInputToIso(values.registrationEndsAt),
    checkInStartsAt: localInputToIso(values.checkInStartsAt),
    startsAt: localInputToIso(values.startsAt),
  };
}

interface TournamentFormProps {
  /** Giải đang sửa (trang Thiết lập). Bỏ trống = tạo giải mới. */
  initial?: Tournament;
  submitLabel: string;
  /** Link của nút Hủy; bỏ trống thì không có nút. */
  cancelTo?: string;
  /**
   * Giải đã bắt đầu: khóa ô thể thức, số ván, số người tối đa và không gửi các khóa đó, vì server
   * không cho đổi.
   */
  lockStructure?: boolean;
  /** Câu báo sau khi gửi thành công (trang Thiết lập); ẩn khi sửa tiếp. */
  savedMessage?: string;
  /** Gọi API. Ném lỗi thì form hiện nội dung lỗi bằng Alert. */
  onSubmit: (input: CreateTournamentInput) => Promise<void>;
}

/** Form thông tin giải, dùng chung cho trang Tạo giải và trang Thiết lập. */
export function TournamentForm({
  initial,
  submitLabel,
  cancelTo,
  lockStructure = false,
  savedMessage,
  onSubmit,
}: TournamentFormProps) {
  const [values, setValues] = useState(() => initialValues(initial));
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [brokenCover, setBrokenCover] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Chỉ báo lỗi từng ô sau lần bấm gửi đầu tiên, sau đó cập nhật theo từng lần gõ.
  const errors = triedSubmit ? validate(values) : {};
  const hasErrors = Object.keys(errors).length > 0;
  const rounds = SPECIAL_ROUNDS[values.format];
  const coverUrl = values.coverUrl.trim();

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setSaved(false);
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTriedSubmit(true);
    setServerError(null);
    setSaved(false);
    if (Object.keys(validate(values)).length > 0) return;
    const input = toInput(values);
    if (lockStructure) for (const key of STRUCTURE_KEYS) delete input[key];
    setSubmitting(true);
    try {
      await onSubmit(input);
      setSaved(true);
    } catch (err) {
      setServerError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="tournament-form" onSubmit={handleSubmit} noValidate>
      <Card title="Thông tin giải">
        <div className="tournament-form-fields">
          <div className="tournament-form-grid">
            <TextField
              label="Tên giải"
              placeholder="Ví dụ: Weekly #6"
              maxLength={120}
              required
              value={values.name}
              error={errors.name}
              onChange={(e) => update('name', e.target.value)}
            />
            <TextField
              label="Game"
              placeholder="Ví dụ: Street Fighter 6"
              maxLength={64}
              required
              value={values.game}
              error={errors.game}
              onChange={(e) => update('game', e.target.value)}
            />
          </div>
          <TextAreaField
            label="Giới thiệu"
            value={values.description}
            onChange={(e) => update('description', e.target.value)}
          />
          <TextAreaField
            label="Luật thi đấu"
            value={values.rules}
            onChange={(e) => update('rules', e.target.value)}
          />
          <CoverField
            value={values.coverUrl}
            error={errors.coverUrl}
            onChange={(url) => update('coverUrl', url)}
            onUploading={setUploading}
          />
          {coverUrl && !coverUrlError(coverUrl) && brokenCover !== coverUrl && (
            <img
              className="tournament-form-cover"
              src={coverUrl}
              alt="Xem trước ảnh bìa"
              onError={() => setBrokenCover(coverUrl)}
            />
          )}
          {coverUrl && brokenCover === coverUrl && (
            <p className="field-hint">Không tải được ảnh từ link này, kiểm tra lại link.</p>
          )}
        </div>
      </Card>

      <Card title="Thể thức và số ván">
        <div className="tournament-form-fields">
          {lockStructure && (
            <p className="field-hint">
              Giải đã bắt đầu nên không đổi được thể thức, số ván và số người tối đa.
            </p>
          )}
          <div className="tournament-form-grid">
            <SelectField
              label="Thể thức"
              options={formatOptions}
              disabled={lockStructure}
              value={values.format}
              onChange={(e) => update('format', e.target.value as TournamentFormat)}
            />
            <SelectField
              label="Số ván mỗi trận"
              options={bestOfOptions}
              disabled={lockStructure}
              value={values.bestOf}
              onChange={(e) => update('bestOf', Number(e.target.value) as BestOf)}
            />
            <TextField
              label="Số người tối đa"
              type="number"
              inputMode="numeric"
              min={2}
              max={256}
              step={1}
              disabled={lockStructure}
              value={values.maxParticipants}
              error={errors.maxParticipants}
              onChange={(e) => update('maxParticipants', e.target.value)}
            />
          </div>
          {rounds.length > 0 && (
            <CheckboxField
              label="Chỉnh riêng vòng đặc biệt"
              hint="Ví dụ: cả giải Bo3, riêng chung kết Bo5. Vòng không chỉnh dùng số ván chung."
              disabled={lockStructure}
              checked={values.customRounds}
              onChange={(e) => update('customRounds', e.target.checked)}
            />
          )}
          {rounds.length > 0 && values.customRounds && (
            <div className="tournament-form-rounds" role="group" aria-label="Số ván vòng đặc biệt">
              {rounds.map(({ key, label }) => (
                <SelectField
                  key={key}
                  label={label}
                  options={bestOfOptions}
                  disabled={lockStructure}
                  value={values.overrides[key] ?? values.bestOf}
                  onChange={(e) =>
                    update('overrides', {
                      ...values.overrides,
                      [key]: Number(e.target.value) as BestOf,
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card title="Đăng ký và thời gian">
        <div className="tournament-form-fields">
          <CheckboxField
            label="Cần ban tổ chức duyệt"
            hint="Bật: người đăng ký phải chờ duyệt. Tắt: đăng ký xong là được tham gia."
            checked={values.requireApproval}
            onChange={(e) => update('requireApproval', e.target.checked)}
          />
          <div className="tournament-form-grid">
            <TextField
              label="Hết hạn đăng ký"
              type="datetime-local"
              value={values.registrationEndsAt}
              error={errors.registrationEndsAt}
              onChange={(e) => update('registrationEndsAt', e.target.value)}
            />
            <TextField
              label="Mở check-in"
              type="datetime-local"
              value={values.checkInStartsAt}
              error={errors.checkInStartsAt}
              onChange={(e) => update('checkInStartsAt', e.target.value)}
            />
            <TextField
              label="Bắt đầu thi đấu"
              type="datetime-local"
              value={values.startsAt}
              error={errors.startsAt}
              onChange={(e) => update('startsAt', e.target.value)}
            />
          </div>
          <p className="field-hint">
            Giờ theo máy của bạn. Các mốc thời gian có thể để trống và điền sau.
          </p>
        </div>
      </Card>

      {hasErrors && <Alert tone="error">Kiểm tra lại các ô báo đỏ ở trên.</Alert>}
      {serverError && <Alert tone="error">{serverError}</Alert>}
      {saved && savedMessage && <Alert tone="success">{savedMessage}</Alert>}
      <div className="row">
        <Button type="submit" variant="primary" loading={submitting} disabled={uploading}>
          {submitLabel}
        </Button>
        {cancelTo && (
          <ButtonLink to={cancelTo} variant="ghost">
            Hủy
          </ButtonLink>
        )}
      </div>
    </form>
  );
}
