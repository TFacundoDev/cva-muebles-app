// Pure helper functions shared by the web app and the API.

/** "Sillón Algarrobo" -> "sillon-algarrobo" */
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
 * Builds a WhatsApp link with a pre-filled message.
 * `template` supports {producto} and {link}. Returns null if no number is provided.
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

/** "65 × 66 × 78 cm" (width × depth × height). Returns null if all values are missing. */
export function formatDimensions(
  widthCm: number | null,
  depthCm: number | null,
  heightCm: number | null,
): string | null {
  const parts = [widthCm, depthCm, heightCm].filter((v): v is number => v != null);
  if (parts.length === 0) return null;
  return `${parts.join(' × ')} cm`;
}

export function formatPrice(price: number | null): string {
  if (price == null) return 'Consultar precio';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(price);
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Builds the WhatsApp inquiry text for furniture items saved in favorites. */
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
