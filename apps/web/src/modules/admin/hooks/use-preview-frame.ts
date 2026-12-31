'use client';

import type { ProductDetailDto } from '@cva/shared';
import { type RefObject, useCallback, useEffect, useState } from 'react';
import {
  type FromFrame,
  type PreviewScene,
  parseFromFrame,
  readMessage,
  type SceneReason,
  type ToFrame,
} from '@/modules/preview/protocol';
import { useAuth } from '@/shared/auth/auth-context';
import { getAdminProduct } from '../services/admin.client';
import { findNewerIds } from '../utils/newer-ids';

const DEBOUNCE_MS = 200;

type Catalog = Extract<FromFrame, { type: 'cva-preview:ready' }>['catalog'];

/**
 * Editor side of the preview protocol: waits for the iframe, sends it the draft
 * whenever it changes, and reports whether the product shows up in the scene.
 *
 * @returns Whether the current document rendered a scene, the reason the product is
 * missing from it, and the iframe load handler.
 */
export function usePreviewFrame({
  frame,
  scene,
  draft,
  createdAt,
  frameKey,
}: {
  frame: RefObject<HTMLIFrameElement | null>;
  scene: PreviewScene;
  draft: ProductDetailDto;
  /** Creation date of the saved product, or `undefined` for a new one. */
  createdAt?: string;
  /** Changes whenever the iframe loads a new document. */
  frameKey: string;
}) {
  const { api } = useAuth();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [newerIds, setNewerIds] = useState<string[] | null>(null);
  const [status, setStatus] = useState<{ scene: PreviewScene; reason: SceneReason | null } | null>(null);
  // Counts `ready` messages: each one gets the current state, even with a known catalog.
  const [greetings, setGreetings] = useState(0);
  const json = JSON.stringify(draft);
  const [settled, setSettled] = useState(json);

  const post = useCallback(
    (message: ToFrame) => frame.current?.contentWindow?.postMessage(message, window.location.origin),
    [frame],
  );

  useEffect(() => {
    const timer = setTimeout(() => setSettled(json), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [json]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const message = readMessage(event, frame.current?.contentWindow, parseFromFrame);
      if (message?.type === 'cva-preview:ready') {
        // An equal catalog keeps its identity, so creation dates are not looked up again.
        setCatalog((previous) =>
          JSON.stringify(previous) === JSON.stringify(message.catalog) ? previous : message.catalog,
        );
        setGreetings((count) => count + 1);
      }
      if (message?.type === 'cva-preview:status') setStatus({ scene: message.scene, reason: message.reason });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [frame]);

  // A new document has rendered nothing yet.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the trigger.
  useEffect(() => setStatus(null), [frameKey]);

  const id = draft.id;
  useEffect(() => {
    if (!catalog) return;
    if (!createdAt) {
      setNewerIds([]);
      return;
    }
    let cancelled = false;
    const createdAtOf = async (other: string) => (await getAdminProduct(api, other)).createdAt;
    findNewerIds(catalog, { id, createdAt }, createdAtOf)
      // Without dates the preview still works, treating the product as the newest one.
      .catch(() => [])
      .then((ids) => {
        if (!cancelled) setNewerIds(ids);
      });
    return () => {
      cancelled = true;
    };
  }, [api, catalog, id, createdAt]);

  useEffect(() => {
    if (!greetings || !catalog || !newerIds) return;
    post({ type: 'cva-preview:state', scene, draft: JSON.parse(settled), newerIds });
  }, [greetings, catalog, newerIds, scene, settled, post]);

  /** Asks an already loaded preview to announce itself, in case its first message was missed. */
  const onLoad = useCallback(() => void post({ type: 'cva-preview:hello' }), [post]);

  return { rendered: status !== null, reason: status?.scene === scene ? status.reason : null, onLoad };
}
