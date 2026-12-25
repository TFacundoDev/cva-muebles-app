import type { GalleryMineDto, MeDto, ProfileUpdate, UploadTicketDto } from '@cva/shared';
import { type Api, ApiError } from '@/shared/api/browser-client';

/** Updates the authenticated user's display name. */
export function updateProfile(api: Api, input: ProfileUpdate): Promise<MeDto> {
  return api.patch<MeDto>('/me', input);
}

/**
 * Uploads the profile photo in 3 steps:
 * 1. Request a signed URL from the API.
 * 2. Upload the binary directly to storage.
 * 3. Confirm the key to process and save the avatar.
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

/** Removes the user's current profile photo. */
export function deleteAvatar(api: Api): Promise<MeDto> {
  return api.del<MeDto>('/me/avatar');
}

/** Lists photos uploaded by the authenticated user along with their status. */
export function listMyGallery(api: Api): Promise<GalleryMineDto[]> {
  return api.get<GalleryMineDto[]>('/gallery/mine');
}

/** Deletes one of the user's gallery photos regardless of status. */
export function deleteMyPhoto(api: Api, id: string): Promise<void> {
  return api.del(`/gallery/mine/${encodeURIComponent(id)}`);
}

/** Deletes all store data associated with the account. */
export function deleteAccount(api: Api): Promise<void> {
  return api.del('/me');
}
