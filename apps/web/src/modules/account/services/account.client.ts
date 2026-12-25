import type { GalleryMineDto, MeDto, ProfileUpdate, UploadTicketDto } from '@cva/shared';
import { type Api, ApiError } from '@/shared/api/browser-client';

/**
 * Updates the authenticated user's display name.
 *
 * @param api - Authenticated browser API client.
 * @param input - Validated profile update payload.
 * @returns Updated user profile DTO.
 */
export function updateProfile(api: Api, input: ProfileUpdate): Promise<MeDto> {
  return api.patch<MeDto>('/me', input);
}

/**
 * Uploads a new profile photo in three steps: requests a signed URL, uploads the binary
 * directly to storage, and confirms the storage key on the API.
 *
 * @param api - Authenticated browser API client.
 * @param file - Image file selected by the user.
 * @returns Updated user profile DTO containing the new avatar URL.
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

/**
 * Removes the authenticated user's current profile photo.
 *
 * @param api - Authenticated browser API client.
 * @returns Updated user profile DTO with a cleared avatar URL.
 */
export function deleteAvatar(api: Api): Promise<MeDto> {
  return api.del<MeDto>('/me/avatar');
}

/**
 * Lists gallery photos uploaded by the authenticated user along with their moderation status.
 *
 * @param api - Authenticated browser API client.
 * @returns User's gallery submissions.
 */
export function listMyGallery(api: Api): Promise<GalleryMineDto[]> {
  return api.get<GalleryMineDto[]>('/gallery/mine');
}

/**
 * Deletes one of the authenticated user's gallery photos regardless of moderation status.
 *
 * @param api - Authenticated browser API client.
 * @param id - Gallery post identifier.
 */
export function deleteMyPhoto(api: Api, id: string): Promise<void> {
  return api.del(`/gallery/mine/${encodeURIComponent(id)}`);
}

/**
 * Permanently deletes all store data associated with the authenticated user's account.
 *
 * @param api - Authenticated browser API client.
 */
export function deleteAccount(api: Api): Promise<void> {
  return api.del('/me');
}
