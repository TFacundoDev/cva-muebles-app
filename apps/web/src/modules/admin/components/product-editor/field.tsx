import type { ReactNode } from 'react';
import type { FieldErrors, ProductField } from '../../utils/product-form';

/** Identifier and error attributes of a form control. */
export function controlProps(field: ProductField, errors: FieldErrors) {
  return {
    id: `p-${field}`,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `p-${field}-error` : undefined,
  };
}

/**
 * Label, control, one line hint, and the field's error.
 *
 * @returns Form field wrapper.
 */
export function Field({
  field,
  label,
  errors,
  hint,
  children,
}: {
  field: ProductField;
  label: ReactNode;
  errors: FieldErrors;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={`p-${field}`} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
      {errors[field] && (
        <p id={`p-${field}-error`} className="mt-1.5 text-[13px] font-semibold text-[#9b2c1f]">
          {errors[field]}
        </p>
      )}
    </div>
  );
}
