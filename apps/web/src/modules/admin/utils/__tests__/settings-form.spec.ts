import { DEFAULT_SETTINGS } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import {
  cleanWhatsappNumber,
  extractMapSrc,
  formatWhatsappNumber,
  hasSettingsChanges,
  insertPlaceholder,
  isMapEmbedUrl,
  mergeSaved,
  validateSettings,
} from '../settings-form';

const EMBED = 'https://www.google.com/maps/embed?pb=!1m18&hl=es';

describe('cleanWhatsappNumber', () => {
  it('keeps only the digits of a pasted number', () => {
    expect(cleanWhatsappNumber('+54 9 379 412-3456')).toBe('5493794123456');
    expect(cleanWhatsappNumber('(549) 379.412 3456')).toBe('5493794123456');
  });

  it('caps the length at 15 digits', () => {
    expect(cleanWhatsappNumber('1234567890123456789')).toBe('123456789012345');
  });
});

describe('formatWhatsappNumber', () => {
  it('groups local numbers and leaves the rest as digits', () => {
    expect(formatWhatsappNumber('5493794123456')).toBe('+54 9 379 412-3456');
    expect(formatWhatsappNumber('549379412')).toBe('+549379412');
    expect(formatWhatsappNumber('59899123456')).toBe('+59899123456');
  });
});

describe('extractMapSrc', () => {
  it('takes the src out of a pasted iframe and decodes ampersands', () => {
    const snippet = `<iframe src="${EMBED.replace('&', '&amp;')}" width="600" style="border:0;"></iframe>`;

    expect(extractMapSrc(snippet)).toBe(EMBED);
  });

  it('copes with line breaks removed by the input and with single quotes', () => {
    expect(extractMapSrc(`<iframesrc='${EMBED}'></iframe>`)).toBe(EMBED);
  });

  it('leaves links and snippets without src as typed', () => {
    expect(extractMapSrc(EMBED)).toBe(EMBED);
    expect(extractMapSrc('<iframe data-src="x"></iframe>')).toBe('<iframe data-src="x"></iframe>');
  });
});

describe('isMapEmbedUrl', () => {
  it('accepts only https Google Maps embeds', () => {
    expect(isMapEmbedUrl(EMBED)).toBe(true);
    expect(isMapEmbedUrl(EMBED.replace('https', 'http'))).toBe(false);
    expect(isMapEmbedUrl('https://www.google.com.evil.test/maps/embed?pb=1')).toBe(false);
    expect(isMapEmbedUrl('https://maps.app.goo.gl/abc')).toBe(false);
    expect(isMapEmbedUrl('https://www.google.com/search?output=embed')).toBe(false);
    expect(isMapEmbedUrl('https://maps.google.com/maps?q=Corrientes&output=embed')).toBe(true);
    expect(isMapEmbedUrl('not a link')).toBe(false);
  });
});

describe('insertPlaceholder', () => {
  it('replaces the selection and leaves the caret after the placeholder', () => {
    expect(insertPlaceholder('Hola X!', '{link}', 5, 6)).toEqual({ text: 'Hola {link}!', caret: 11 });
  });

  it('refuses to exceed the limit', () => {
    expect(insertPlaceholder('a'.repeat(298), '{link}', 0, 0)).toBeNull();
  });
});

describe('validateSettings', () => {
  it('rejects a map link the store could not show in a frame', () => {
    const { errors } = validateSettings({ ...DEFAULT_SETTINGS, mapEmbedUrl: 'https://maps.app.goo.gl/abc' });
    expect(errors).toEqual({ mapEmbedUrl: 'Ese link no muestra el mapa. Copialo desde “Insertar un mapa”.' });
  });

  it('explains bad links in Spanish and accepts empty ones', () => {
    const result = validateSettings({
      ...DEFAULT_SETTINGS,
      mapLink: 'maps.google',
      mapEmbedUrl: 'javascript:alert(1)',
    });

    expect(result.errors).toEqual({
      mapLink: 'Pegá un link que empiece con https://',
      mapEmbedUrl: 'Pegá un link que empiece con https://',
    });
    expect(validateSettings(DEFAULT_SETTINGS).errors).toBeNull();
  });
});

describe('dirty state and save merge', () => {
  it('reports changes against the saved settings', () => {
    expect(hasSettingsChanges({ ...DEFAULT_SETTINGS }, DEFAULT_SETTINGS)).toBe(false);
    expect(hasSettingsChanges({ ...DEFAULT_SETTINGS, city: 'Goya' }, DEFAULT_SETTINGS)).toBe(true);
  });

  it('keeps fields edited after the request was sent', () => {
    const sent = { ...DEFAULT_SETTINGS, storeName: ' Taller ', city: 'Goya' };
    const current = { ...sent, city: 'Esquina' };
    const saved = { ...sent, storeName: 'Taller' };

    expect(mergeSaved(current, sent, saved)).toEqual({ ...saved, city: 'Esquina' });
  });
});
