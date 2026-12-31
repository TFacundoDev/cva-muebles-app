import type { ReactNode } from 'react';
import type { SettingsErrors, SettingsField } from '../../utils/settings-form';

/** Identifier and error attributes of a settings control. */
export function settingsControlProps(field: SettingsField, errors: SettingsErrors) {
  return {
    id: `s-${field}`,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `s-${field}-error` : undefined,
  };
}

/**
 * Label, control, one line hint, and the field's error.
 *
 * @returns Form field wrapper.
 */
export function SettingsFieldRow({
  field,
  label,
  errors,
  hint,
  children,
}: {
  field: SettingsField;
  label: string;
  errors: SettingsErrors;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={`s-${field}`} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
      {errors[field] && (
        <p id={`s-${field}-error`} className="mt-1.5 text-[13px] font-semibold text-[#9b2c1f]">
          {errors[field]}
        </p>
      )}
    </div>
  );
}
