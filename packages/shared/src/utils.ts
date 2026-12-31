// Pure helper functions shared by the web app and the API.

/**
 * Converts a display name into a URL-safe lowercase ASCII slug.
 *
 * @param text - Input text to slugify (for example, `"Sillón Algarrobo"`).
 * @returns Normalized slug truncated to 80 characters.
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics
    .toLowerCase()
    .replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Builds a WhatsApp `wa.me` link with a pre-filled inquiry message.
 *
 * @param number - Recipient phone number (digits are extracted automatically).
 * @param template - Message template supporting `{producto}` and `{link}` placeholders.
 * @param vars - Placeholder values to interpolate into the message.
 * @returns Formatted WhatsApp URL, or `null` if no phone digits are present.
 */
export function buildWhatsAppLink(
  number: string,
  template: string,
  vars: { producto?: string; link?: string } = {},
): string | null {
  const digits = number.replace(/\D/g, '');
  if (!digits) return null;
  const message = template
    .replaceAll('{producto}', vars.producto ?? '')
    .replaceAll('{link}', vars.link ?? '')
    .replace(/\s*\(\s*\)/g, '') // empty "( )" when there is no link
    .replace(/\s{2,}/g, ' ')
    .trim();
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

/**
 * Formats furniture dimensions in centimeters as a display string (for example, `"65 × 66 × 78 cm"`).
 *
 * @param widthCm - Width in centimeters, or `null` if unspecified.
 * @param depthCm - Depth in centimeters, or `null` if unspecified.
 * @param heightCm - Height in centimeters, or `null` if unspecified.
 * @returns Formatted dimension string, or `null` when all dimensions are missing.
 */
export function formatDimensions(
  widthCm: number | null,
  depthCm: number | null,
  heightCm: number | null,
): string | null {
  const parts = [widthCm, depthCm, heightCm].filter((v): v is number => v != null);
  if (parts.length === 0) return null;
  return `${parts.join(' × ')} cm`;
}

/**
 * Formats a product price in Argentine pesos (`ARS`), or returns a consultation prompt when unset.
 *
 * @param price - Product price in ARS, or `null` when price is on request.
 * @returns Localized currency string or `"Consultar precio"`.
 */
export function formatPrice(price: number | null): string {
  if (price == null) return 'Consultar precio';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(price);
}

/**
 * Formats a byte count into a human-readable `KB` or `MB` string.
 *
 * @param bytes - File size in bytes, or `null`.
 * @returns Formatted size string, or an empty string if `bytes` is `null`.
 */
export function formatBytes(bytes: number | null): string {
  if (bytes == null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Builds the WhatsApp inquiry message text for furniture items saved in favorites.
 *
 * @param productNames - Names of the saved furniture items.
 * @returns Ready-to-send Spanish inquiry message tailored to zero, one, or multiple items.
 */
export function buildFavoritesWhatsAppText(productNames: string[]): string {
  const cleaned = productNames.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return 'Hola, quería consultar por muebles del catálogo.';
  }
  if (cleaned.length === 1) {
    return `Hola, me interesa este mueble que guardé en favoritos: ${cleaned[0]}.`;
  }
  return `Hola, me interesan estos muebles que guardé en favoritos:\n${cleaned.map((name) => `- ${name}`).join('\n')}`;
}
