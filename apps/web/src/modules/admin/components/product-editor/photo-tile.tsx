import type { ImageDto } from '@cva/shared';
import Image from 'next/image';
import { Icon, type IconName } from '@/shared/ui/ui';

function IconAction({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-tint disabled:cursor-default disabled:opacity-30"
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

/**
 * One product photo with its cover, ordering, and delete controls.
 *
 * @returns List item card.
 */
export function PhotoTile({
  image,
  index,
  total,
  onMove,
  onCover,
  onDelete,
}: {
  image: ImageDto;
  /** Position in the gallery; the first one is the cover. */
  index: number;
  total: number;
  onMove(step: -1 | 1): void;
  onCover(): void;
  onDelete(): void;
}) {
  return (
    <li className="card flex min-w-0 flex-col gap-1 !rounded-xl p-1.5">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-tint">
        <Image src={image.url} alt={`Foto ${index + 1}`} fill unoptimized className="object-cover" />
        {index === 0 && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">
            <Icon name="star" size={13} /> Portada
          </span>
        )}
      </div>
      <div className="flex justify-between">
        <IconAction
          icon="left"
          label={`Mover antes la foto ${index + 1}`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
        />
        <IconAction
          icon="right"
          label={`Mover después la foto ${index + 1}`}
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        />
        <IconAction icon="trash" label={`Borrar foto ${index + 1}`} onClick={onDelete} />
      </div>
      {index > 0 && (
        <button
          type="button"
          onClick={onCover}
          className="min-h-11 cursor-pointer rounded-lg text-[13px] font-semibold text-acc hover:bg-tint"
        >
          Usar como portada
        </button>
      )}
    </li>
  );
}
