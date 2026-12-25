'use client';

import Image from 'next/image';
import { useState } from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[12px]',
  md: 'h-11 w-11 text-[15px]',
  lg: 'h-16 w-16 text-[20px]',
};

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'CV';
  return trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Circular user avatar that displays the profile image or falls back to initials on missing/failed loads. */
export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}: {
  name: string;
  avatarUrl?: string | null;
  size?: AvatarSize;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmedUrl = avatarUrl?.trim() || null;
  const showImage = Boolean(trimmedUrl) && failedUrl !== trimmedUrl;

  return (
    <span
      className={`inline-flex flex-none items-center justify-center overflow-hidden rounded-full bg-[#f0e3d9] font-serif font-bold text-[#9e4a28] ring-1 ring-black/5 ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage && trimmedUrl ? (
        // Unoptimized: photos may come from external domains not known ahead of time.
        <Image
          src={trimmedUrl}
          alt={name}
          width={64}
          height={64}
          unoptimized
          onError={() => setFailedUrl(trimmedUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
}
