import { type StoreSettings, settingsSchema } from '@cva/shared';

export type SettingsField = keyof StoreSettings;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

/** Every setting, in the order the form shows them. */
export const SETTINGS_FIELDS: readonly SettingsField[] = [
  'storeName',
  'tagline',
  'whatsappNumber',
  'whatsappMessage',
  'address',
  'city',
  'hours',
  'mapLink',
  'mapEmbedUrl',
  'aboutTitle',
  'aboutText',
];

export const MESSAGE_MAX = 300;
const NUMBER_MAX = 15;
const URL_FIELDS: readonly SettingsField[] = ['mapLink', 'mapEmbedUrl'];

/** Keeps the digits of a typed or pasted phone number, such as `+54 9 379 412-3456`. */
export function cleanWhatsappNumber(value: string): string {
  return value.replace(/\D/g, '').slice(0, NUMBER_MAX);
}

/** Number as people read it: `+54 9 379 412-3456` for local numbers, plain digits for the rest. */
export function formatWhatsappNumber(digits: string): string {
  const local = /^549379(\d{3})(\d{4})$/.exec(digits);
  return local ? `+54 9 379 ${local[1]}-${local[2]}` : `+${digits}`;
}

/**
 * Takes the address out of a pasted Google Maps `<iframe>` snippet. The snippet is
 * only read as text, never turned into markup.
 *
 * @returns The `src` of the snippet, or the value untouched when it is not one.
 */
export function extractMapSrc(value: string): string {
  if (!/<iframe/i.test(value)) return value;
  // Pasting into an input drops line breaks, so `src` may be glued to the text before it.
  const src = /(?<!-)src\s*=\s*(["'])(.*?)\1/i.exec(value)?.[2];
  return src === undefined ? value : src.replaceAll('&amp;', '&').trim();
}

/** Whether the address is a Google Maps embed, the only kind shown in a frame. */
export function isMapEmbedUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    const google = ['www.google.com', 'google.com', 'maps.google.com'].includes(url.hostname);
    const embed = /^\/maps\/embed(\/|$)/.test(url.pathname) || url.searchParams.get('output') === 'embed';
    return url.protocol === 'https:' && google && embed && url.pathname.startsWith('/maps');
  } catch {
    return false;
  }
}

/**
 * Inserts a placeholder over the selection of a text.
 *
 * @returns New text and caret position, or `null` when it would not fit.
 */
export function insertPlaceholder(
  text: string,
  placeholder: string,
  start: number,
  end: number,
  max = MESSAGE_MAX,
): { text: string; caret: number } | null {
  const next = text.slice(0, start) + placeholder + text.slice(end);
  return next.length > max ? null : { text: next, caret: start + placeholder.length };
}

/**
 * Validates the form with the API schema, one message per field, in words the owner
 * understands. Links must be `https` ones.
 *
 * @returns Parsed settings, or the errors to show.
 */
export function validateSettings(
  form: StoreSettings,
): { data: StoreSettings; errors: null } | { data: null; errors: SettingsErrors } {
  const parsed = settingsSchema.safeParse(form);
  const errors: SettingsErrors = {};
  for (const issue of parsed.error?.issues ?? []) {
    const field = issue.path[0] as SettingsField;
    errors[field] ??= issue.message;
  }
  for (const field of URL_FIELDS) {
    const value = form[field].trim();
    if (!value) continue;
    if (!/^https:\/\//i.test(value) || errors[field]) errors[field] = 'Pegá un link que empiece con https://';
    if (value.length > 1000) errors[field] = 'Ese link es demasiado largo.';
  }
  // The store shows this address in a frame, and Google refuses to be framed from any other link.
  if (form.mapEmbedUrl.trim() && !errors.mapEmbedUrl && !isMapEmbedUrl(form.mapEmbedUrl)) {
    errors.mapEmbedUrl = 'Ese link no muestra el mapa. Copialo desde “Insertar un mapa”.';
  }
  if (parsed.success && Object.keys(errors).length === 0) return { data: parsed.data, errors: null };
  return { data: null, errors };
}

/** Whether the form differs from the saved settings. */
export function hasSettingsChanges(form: StoreSettings, saved: StoreSettings): boolean {
  return SETTINGS_FIELDS.some((field) => form[field] !== saved[field]);
}

/**
 * Applies a save response to the form. Fields edited after the request was sent keep
 * the newer value.
 *
 * @param current - Form when the response arrived.
 * @param sent - Form when the request was sent.
 * @param saved - Settings returned by the API.
 */
export function mergeSaved(current: StoreSettings, sent: StoreSettings, saved: StoreSettings): StoreSettings {
  const next = { ...saved };
  for (const field of SETTINGS_FIELDS) {
    if (current[field] !== sent[field]) next[field] = current[field];
  }
  return next;
}
