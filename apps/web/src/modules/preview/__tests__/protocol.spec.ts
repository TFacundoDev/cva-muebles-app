import { describe, expect, it } from 'vitest';
import { parseFromFrame, parseToFrame, readMessage } from '../protocol';

const draft = {
  id: 'p1',
  slug: 'mesa',
  name: 'Mesa',
  description: '',
  materials: '',
  status: 'published',
  price: null,
  widthCm: 80,
  depthCm: null,
  heightCm: null,
  has3d: false,
  featured: false,
  coverUrl: null,
  woods: [],
  category: { id: 'c1', name: 'Living', slug: 'living' },
  images: [],
  model: null,
};

const state = { type: 'cva-preview:state', scene: 'ficha', draft, newerIds: [] };

const event = (data: unknown, origin = window.location.origin, source: Window | null = window) =>
  new MessageEvent('message', { data, origin, source });

describe('preview protocol', () => {
  it('accepts a valid message from this origin and the expected window', () => {
    expect(readMessage(event(state), window, parseToFrame)).toEqual(state);
  });

  it('ignores another origin, another source, or no expected window', () => {
    const other = document.body.appendChild(document.createElement('iframe')).contentWindow;
    expect(readMessage(event(state, 'https://evil.example'), window, parseToFrame)).toBeNull();
    expect(readMessage(event(state, window.location.origin, other), window, parseToFrame)).toBeNull();
    expect(readMessage(event(state, window.location.origin, null), null, parseToFrame)).toBeNull();
  });

  it.each([
    null,
    'cva-preview:state',
    { type: 'other' },
    { ...state, scene: 'admin' },
    { ...state, newerIds: [1] },
    { ...state, draft: { ...draft, woods: 'Algarrobo' } },
    { ...state, draft: { ...draft, slug: '"] body' } },
    { ...state, draft: { ...draft, coverUrl: 'javascript:alert(1)' } },
    { ...state, draft: { ...draft, coverUrl: 'blob:null/1' } },
    { ...state, draft: { ...draft, images: [{ id: 'i' }] } },
  ])('ignores the malformed editor message %#', (data) => {
    expect(readMessage(event(data), window, parseToFrame)).toBeNull();
  });

  it('accepts photos that are only picked in this browser', () => {
    const url = `blob:${window.location.origin}/1`;
    const data = { ...state, draft: { ...draft, coverUrl: url, images: [{ id: url, url, sortOrder: 0 }] } };
    expect(readMessage(event(data), window, parseToFrame)).toEqual(data);
  });

  it('validates preview messages', () => {
    const status = { type: 'cva-preview:status', scene: 'portada', reason: 'not-featured' };
    expect(parseFromFrame(status)).toEqual(status);
    expect(parseFromFrame({ ...status, reason: 'whatever' })).toBeNull();
    expect(parseFromFrame({ type: 'cva-preview:ready', catalog: [{ id: 'a' }] })).toBeNull();
  });
});
