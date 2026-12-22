'use client';

import {
  MAX_AI_IMAGES,
  MAX_MODEL_UPLOAD_BYTES,
  type ModelAdminDto,
  type ModelSourceKind,
  type ProductAdminDto,
} from '@cva/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { loadModelViewer } from '@/shared/lib/model-viewer';
import type { ModelViewerElement } from '@/types/model-viewer';
import {
  ADMIN_PATHS,
  attachProductModel,
  deleteProductModel,
  generateProductModelWithAi,
  getProductModel,
  saveProductModelPoster,
  uploadProductModelFile,
} from '../services/admin.client';

/**
 * Lógica del paso 3 del editor: carga manual/escaneo/medida, generación con IA,
 * borrado y polling cada 2000ms mientras la API procesa el modelo.
 */
export function useModelStep({
  product,
  onChange,
}: {
  product: ProductAdminDto;
  onChange(): Promise<void>;
}) {
  const { api } = useAuth();
  const capabilities = useApiData<{ ai: boolean }>(ADMIN_PATHS.modelCapabilities);
  const [tab, setTab] = useState<ModelSourceKind>('upload');
  const [model, setModel] = useState<ModelAdminDto | null>(product.modelAdmin);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiFiles, setAiFiles] = useState<File[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const working = model?.status === 'pending' || model?.status === 'processing';
  const hasDimensions = !!(product.widthCm && product.depthCm && product.heightCm);

  // Mientras la API procesa, se consulta el estado cada 2 segundos.
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(async () => {
      try {
        const next = await getProductModel(api, product.id);
        setModel(next);
        if (next.status === 'ready' || next.status === 'error') {
          clearInterval(timer);
          await onChange();
        }
      } catch {
        // Un fallo de red momentáneo: se vuelve a intentar en la próxima vuelta.
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [working, api, product.id, onChange]);

  async function start(action: () => Promise<ModelAdminDto>) {
    setError(null);
    try {
      setModel(await action());
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setProgress(null);
    }
  }

  const uploadModel = (file: File | undefined, source: ModelSourceKind) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setError('El archivo tiene que ser .glb (glTF binario). Si tenés un .gltf, .obj o .fbx, exportalo como GLB.');
      return;
    }
    if (file.size > MAX_MODEL_UPLOAD_BYTES) {
      setError('El archivo pesa más de 100 MB.');
      return;
    }
    return start(async () => {
      const key = await uploadProductModelFile(api, product.id, file, 'model', (fraction) =>
        setProgress(`Subiendo… ${Math.round(fraction * 100)}%`),
      );
      setProgress('Registrando…');
      return attachProductModel(api, product.id, { source, key });
    });
  };

  const generateWithAi = () =>
    start(async () => {
      const imageKeys: string[] = [];
      for (const [index, file] of aiFiles.entries()) {
        setProgress(`Subiendo foto ${index + 1} de ${aiFiles.length}…`);
        imageKeys.push(await uploadProductModelFile(api, product.id, file, 'image'));
      }
      setProgress('Pidiendo el modelo…');
      const result = await generateProductModelWithAi(api, product.id, imageKeys);
      setAiFiles([]);
      return result;
    });

  const requestRemoveModel = () => {
    setConfirmingDelete(true);
  };

  const cancelRemoveModel = () => {
    if (!deleting) setConfirmingDelete(false);
  };

  const confirmRemoveModel = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteProductModel(api, product.id);
      setModel(null);
      await onChange();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const selectTab = (nextTab: ModelSourceKind) => {
    setTab(nextTab);
    setError(null);
  };

  const selectAiFiles = (files: FileList | null) => {
    setAiFiles([...(files ?? [])].slice(0, MAX_AI_IMAGES));
  };

  return {
    capabilities,
    tab,
    selectTab,
    model,
    setModel,
    progress,
    error,
    aiFiles,
    selectAiFiles,
    working,
    hasDimensions,
    confirmingDelete,
    deleting,
    uploadModel,
    generateWithAi,
    requestRemoveModel,
    cancelRemoveModel,
    confirmRemoveModel,
  };
}

/**
 * Carga el visor 3D y captura la foto de portada (automáticamente a los 600ms
 * tras `load` cuando el modelo todavía no tiene portada, o a pedido del usuario).
 */
export function useModelPreview({
  productId,
  hasPoster,
  onSaved,
}: {
  productId: string;
  hasPoster: boolean;
  onSaved(model: ModelAdminDto): void;
}) {
  const { api } = useAuth();
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const autoDone = useRef(false);

  useEffect(() => {
    void loadModelViewer().then(() => setReady(true));
  }, []);

  const capture = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    setState('saving');
    try {
      const blob = await viewer.toBlob({ mimeType: 'image/png', idealAspect: true });
      const file = new File([blob], 'portada.png', { type: 'image/png' });
      const key = await uploadProductModelFile(api, productId, file, 'image');
      onSaved(await saveProductModelPoster(api, productId, key));
      setState('saved');
    } catch {
      setState('error');
    }
  }, [api, productId, onSaved]);

  // Un modelo recién procesado no tiene portada: se saca sola cuando termina de cargar.
  const onLoad = useCallback(() => {
    if (hasPoster || autoDone.current) return;
    autoDone.current = true;
    setTimeout(() => void capture(), 600);
  }, [hasPoster, capture]);

  const setViewer = useCallback(
    (element: ModelViewerElement | null) => {
      viewerRef.current?.removeEventListener('load', onLoad);
      viewerRef.current = element;
      element?.addEventListener('load', onLoad);
    },
    [onLoad],
  );

  return { ready, state, capture, setViewer };
}
