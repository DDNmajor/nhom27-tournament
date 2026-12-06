import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

interface FieldShellProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
}

function FieldShell({ id, label, hint, error, children }: FieldShellProps) {
  return (
    <div className={`field${error ? ' field-invalid' : ''}`}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-msg`}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={`${id}-msg`}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

interface CommonProps {
  label: ReactNode;
  /** Dòng gợi ý dưới ô (ẩn khi có lỗi). */
  hint?: ReactNode;
  /** Thông báo lỗi của riêng ô này. */
  error?: string | null;
}

/** Ô nhập một dòng có nhãn: `<TextField label="Tên giải" value={name} onChange={...} />`. */
export function TextField({
  label,
  hint,
  error,
  id,
  ...rest
}: CommonProps & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <input
        id={fieldId}
        className="input"
        aria-invalid={!!error}
        aria-describedby={`${fieldId}-msg`}
        {...rest}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  id,
  rows = 4,
  ...rest
}: CommonProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <textarea
        id={fieldId}
        rows={rows}
        className="input"
        aria-invalid={!!error}
        aria-describedby={`${fieldId}-msg`}
        {...rest}
      />
    </FieldShell>
  );
}

export interface SelectOption {
  value: string | number;
  label: string;
}

export function SelectField({
  label,
  hint,
  error,
  id,
  options,
  ...rest
}: CommonProps & SelectHTMLAttributes<HTMLSelectElement> & { options: SelectOption[] }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <select
        id={fieldId}
        className="input"
        aria-invalid={!!error}
        aria-describedby={`${fieldId}-msg`}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

/** Ô tick có nhãn bên phải, ví dụ "Cần ban tổ chức duyệt". */
export function CheckboxField({
  label,
  hint,
  id,
  ...rest
}: Omit<CommonProps, 'error'> & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="field field-check">
      <label htmlFor={fieldId}>
        <input id={fieldId} type="checkbox" {...rest} />
        <span>{label}</span>
      </label>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}
