import { DEFAULT_SETTINGS } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import { storeDirectionsUrl, storeMapUrl } from '../store-map';

const withAddress = { ...DEFAULT_SETTINGS, address: 'Calle Falsa 123 #2', city: 'Goya' };
const QUERY = 'Calle%20Falsa%20123%20%232%2C%20Goya%2C%20Argentina';

describe('store map', () => {
  it('prefers what the owner pasted', () => {
    const settings = {
      ...withAddress,
      mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
      mapLink: 'https://maps.app.goo.gl/x',
    };
    expect(storeMapUrl(settings)).toBe(settings.mapEmbedUrl);
    expect(storeDirectionsUrl(settings)).toBe(settings.mapLink);
  });

  it('finds the store by its address otherwise', () => {
    expect(storeMapUrl(withAddress)).toBe(`https://www.google.com/maps?q=${QUERY}&z=16&output=embed`);
    expect(storeDirectionsUrl(withAddress)).toBe(`https://www.google.com/maps/search/?api=1&query=${QUERY}`);
  });

  it('has no map for a city alone', () => {
    expect(storeMapUrl(DEFAULT_SETTINGS)).toBeNull();
    expect(storeDirectionsUrl(DEFAULT_SETTINGS)).toBeNull();
  });
});
