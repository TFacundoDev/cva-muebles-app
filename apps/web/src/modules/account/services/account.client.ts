import type { GalleryMineDto, MeDto, ProfileUpdate, UploadTicketDto } from '@cva/shared';
import { type Api, ApiError } from '@/shared/api/browser-client';

/** Actualiza el nombre visible del usuario autenticado. */
export function updateProfile(api: Api, input: ProfileUpdate): Promise<MeDto> {
  return api.patch<MeDto>('/me', input);
}

/**
 * Sube la foto de perfil en 3 pasos:
 * 1. Pide URL firmada a la API.
 * 2. Sube el binario directo al almacenamiento.
 * 3. Confirma la clave para procesar y guardar el avatar.
 */
export async function uploadAvatar(api: Api, file: File): Promise<MeDto> {
  const ticket = await api.post<UploadTicketDto>('/me/avatar/upload-url', {
    contentType: file.type,
    sizeBytes: file.size,
  });

  const response = await fetch(ticket.uploadUrl, {
    method: ticket.method,
    headers: ticket.headers,
    body: file,
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'No se pudo subir la foto. Probá de nuevo.');
  }

  return api.post<MeDto>('/me/avatar', { key: ticket.key });
}

/** Quita la foto de perfil actual del usuario. */
export function deleteAvatar(api: Api): Promise<MeDto> {
  return api.del<MeDto>('/me/avatar');
}

/** Lista las fotos subidas por el usuario autenticado junto con su estado. */
export function listMyGallery(api: Api): Promise<GalleryMineDto[]> {
  return api.get<GalleryMineDto[]>('/gallery/mine');
}

/** Borra una foto propia de la galería, en cualquier estado. */
export function deleteMyPhoto(api: Api, id: string): Promise<void> {
  return api.del(`/gallery/mine/${encodeURIComponent(id)}`);
}

/** Borra todos los datos de la cuenta en la tienda. */
export function deleteAccount(api: Api): Promise<void> {
  return api.del('/me');
}
