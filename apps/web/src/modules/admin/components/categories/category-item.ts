import type { CategoryDto } from '@cva/shared';
import type { FormEvent } from 'react';
import type { CategoryFurniture } from '../../utils/category-furniture';

/** State and actions of one category, whether it shows as a home card or as a row. */
export interface CategoryItemProps {
  category: CategoryDto;
  /** Position in the store order, from zero. */
  index: number;
  total: number;
  /** `null` while the products are unavailable. */
  furniture: CategoryFurniture | null;
  /** Draft name while this category is being renamed, otherwise `null`. */
  draft: string | null;
  moving: boolean;
  /** Moves the category to another position. */
  onMove(target: number): void;
  onEdit(): void;
  onDraftChange(name: string): void;
  onSave(event: FormEvent): void;
  onCancel(): void;
  onRemove(): void;
}
