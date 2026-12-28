'use client';

import { useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { addWoods, type FieldErrors, parseWoods } from '../../utils/product-form';
import { controlProps, Field } from './field';

/**
 * Wood names as removable chips. Enter, comma, or leaving the input adds one.
 *
 * @returns Chips and the input to add more.
 */
export function WoodsField({
  value,
  errors,
  onChange,
}: {
  /** Comma separated wood names. */
  value: string;
  errors: FieldErrors;
  onChange(value: string): void;
}) {
  const [typed, setTyped] = useState('');
  const woods = parseWoods(value);

  const commit = (text: string) => {
    setTyped('');
    if (text.trim()) onChange(addWoods(value, text));
  };

  return (
    <Field field="woods" label="Maderas" errors={errors} hint="Enter o coma para agregar.">
      {woods.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {woods.map((wood) => (
            <li key={wood} className="flex max-w-full items-center rounded-full bg-tint pl-3.5 text-[14px]">
              <span className="truncate">{wood}</span>
              <button
                type="button"
                aria-label={`Quitar ${wood}`}
                onClick={() => onChange(woods.filter((item) => item !== wood).join(', '))}
                className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full text-muted hover:text-ink"
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        {...controlProps('woods', errors)}
        value={typed}
        // Phone keyboards do not always report the comma key, so the text is checked too.
        onChange={(event) =>
          event.target.value.includes(',') ? commit(event.target.value) : setTyped(event.target.value)
        }
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          commit(typed);
        }}
        onBlur={() => commit(typed)}
        enterKeyHint="enter"
        placeholder="Ej.: Algarrobo"
        className="field"
      />
    </Field>
  );
}
