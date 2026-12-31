import type { ProductDetailDto } from '@cva/shared';

// Messages exchanged between the product editor and the preview iframe.
// Both sides are same-origin, and every message is checked before use.

/** Storefront scenes the owner can preview. */
export const PREVIEW_SCENES = [
  { id: 'portada', label: 'Portada' },
  { id: 'destacados', label: 'Destacados' },
  { id: 'catalogo', label: 'Catálogo' },
  { id: 'ficha', label: 'Ficha' },
] as const;

/** Identifier of a preview scene. */
export type PreviewScene = (typeof PREVIEW_SCENES)[number]['id'];

const REASONS = ['not-featured', 'crowded-featured', 'crowded-new', 'next-page'] as const;

/** Why the product does not show up in a scene. */
export type SceneReason = (typeof REASONS)[number];

/** Message sent by the editor to the preview. */
export type ToFrame =
  | { type: 'cva-preview:hello' }
  | { type: 'cva-preview:state'; scene: PreviewScene; draft: ProductDetailDto; newerIds: string[] };

/** Message sent by the preview to the editor. */
export type FromFrame =
  | { type: 'cva-preview:ready'; catalog: { id: string; featured: boolean }[] }
  | { type: 'cva-preview:status'; scene: PreviewScene; reason: SceneReason | null };

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string';
const isNumberOrNull = (value: unknown) => value === null || (typeof value === 'number' && Number.isFinite(value));
/** Only web addresses: never `javascript:` or other schemes. */
const isUrl = (value: unknown) => isText(value) && /^((blob:)?https?:\/\/|\/(?!\/))/.test(value);
const isUrlOrNull = (value: unknown) => value === null || isUrl(value);
const isSlug = (value: unknown) => isText(value) && /^[a-z0-9-]*$/.test(value);
const isScene = (value: unknown): value is PreviewScene => PREVIEW_SCENES.some((scene) => scene.id === value);

function isDraft(value: unknown): value is ProductDetailDto {
  if (!isObject(value)) return false;
  const { category, images, model, woods } = value;
  return (
    [value.id, value.name, value.description, value.materials, value.status].every(isText) &&
    isSlug(value.slug) &&
    [value.price, value.widthCm, value.depthCm, value.heightCm].every(isNumberOrNull) &&
    typeof value.has3d === 'boolean' &&
    typeof value.featured === 'boolean' &&
    isUrlOrNull(value.coverUrl) &&
    Array.isArray(woods) &&
    woods.every(isText) &&
    isObject(category) &&
    isText(category.id) &&
    isText(category.name) &&
    isSlug(category.slug) &&
    Array.isArray(images) &&
    images.every((image) => isObject(image) && isText(image.id) && isUrl(image.url)) &&
    (model === null ||
      (isObject(model) && isUrl(model.glbUrl) && isUrlOrNull(model.posterUrl) && isNumberOrNull(model.sizeBytes)))
  );
}

/** Returns the editor message, or `null` when its shape is not the expected one. */
export function parseToFrame(data: unknown): ToFrame | null {
  if (!isObject(data)) return null;
  if (data.type === 'cva-preview:hello') return { type: data.type };
  if (data.type !== 'cva-preview:state') return null;
  const { scene, draft, newerIds } = data;
  if (!isScene(scene) || !isDraft(draft) || !Array.isArray(newerIds) || !newerIds.every(isText)) return null;
  return { type: data.type, scene, draft, newerIds };
}

/** Returns the preview message, or `null` when its shape is not the expected one. */
export function parseFromFrame(data: unknown): FromFrame | null {
  if (!isObject(data)) return null;
  if (data.type === 'cva-preview:ready') {
    const { catalog } = data;
    const valid =
      Array.isArray(catalog) &&
      catalog.every((item) => isObject(item) && isText(item.id) && typeof item.featured === 'boolean');
    return valid ? (data as FromFrame) : null;
  }
  if (data.type !== 'cva-preview:status' || !isScene(data.scene)) return null;
  const known = data.reason === null || REASONS.includes(data.reason as SceneReason);
  return known ? (data as FromFrame) : null;
}

/**
 * Reads a window message only when it comes from this origin and from the expected window.
 *
 * @param event - Received message event.
 * @param source - The only window allowed to send it.
 * @param parse - Shape validator.
 * @returns The validated message, or `null` to ignore the event.
 */
export function readMessage<T>(
  event: MessageEvent,
  source: Window | null | undefined,
  parse: (data: unknown) => T | null,
): T | null {
  if (!source || event.source !== source || event.origin !== window.location.origin) return null;
  return parse(event.data);
}
