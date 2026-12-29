import type { ProductAdminSummaryDto } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import { groupByCategory } from '../category-furniture';

const product = (id: string, status: string, coverUrl: string | null) =>
  ({ id, status, coverUrl, category: { id: 'c1', name: 'Living', slug: 'living' } }) as ProductAdminSummaryDto;

describe('groupByCategory', () => {
  it('counts all furniture but takes the store photo from the first published one with a photo', () => {
    const group = groupByCategory([
      product('draft', 'draft', 'draft.jpg'),
      product('plain', 'published', null),
      product('first', 'published', 'first.jpg'),
      product('second', 'published', 'second.jpg'),
    ]).get('c1');

    expect(group).toEqual({
      count: 4,
      covers: ['draft.jpg', 'first.jpg', 'second.jpg'],
      storeCover: 'first.jpg',
    });
  });

  it('has no store photo while everything is a draft', () => {
    expect(groupByCategory([product('draft', 'draft', 'draft.jpg')]).get('c1')?.storeCover).toBeNull();
  });
});
