'use client';

import { useLayoutEffect, useRef } from 'react';
import { insertPlaceholder, MESSAGE_MAX, type SettingsErrors } from '../../utils/settings-form';
import { SettingsFieldRow, settingsControlProps } from './settings-field';

const PLACEHOLDERS = [
  ['{producto}', 'Nombre del mueble'],
  ['{link}', 'Link'],
] as const;

/**
 * Prefilled WhatsApp message, with buttons that insert the placeholders at the cursor.
 *
 * @returns Textarea and insert buttons.
 */
export function MessageField({
  value,
  errors,
  onChange,
}: {
  value: string;
  errors: SettingsErrors;
  onChange(value: string): void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // Until the textarea has been used, its cursor position means nothing: insert at the end.
  const used = useRef(false);
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (caret.current === null) return;
    ref.current?.focus();
    ref.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  function insert(placeholder: string) {
    const area = ref.current;
    if (!area) return;
    const start = used.current ? area.selectionStart : value.length;
    const end = used.current ? area.selectionEnd : value.length;
    const result = insertPlaceholder(value, placeholder, start, end);
    if (!result) return;
    caret.current = result.caret;
    onChange(result.text);
  }

  return (
    <div>
      <SettingsFieldRow field="whatsappMessage" label="Mensaje que sale escrito" errors={errors}>
        <textarea
          {...settingsControlProps('whatsappMessage', errors)}
          ref={ref}
          rows={3}
          value={value}
          onFocus={() => {
            used.current = true;
          }}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MESSAGE_MAX}
          className="field"
        />
      </SettingsFieldRow>
      <div className="mt-2 flex flex-wrap gap-2">
        {PLACEHOLDERS.map(([placeholder, label]) => (
          <button
            key={placeholder}
            type="button"
            onClick={() => insert(placeholder)}
            disabled={value.length + placeholder.length > MESSAGE_MAX}
            className="pill disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">+</span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
