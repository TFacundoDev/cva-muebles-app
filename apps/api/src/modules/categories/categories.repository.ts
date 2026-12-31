import { Injectable } from '@nestjs/common';
import type { Category } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

/** Repository encapsulating Prisma persistence for catalog categories. */
@Injectable()
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists all categories ordered by `sortOrder` then `name`.
   *
   * @returns All category records.
   */
  list(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  }

  /**
   * Finds a category by primary key.
   *
   * @param id - Category ID.
   * @returns Matching category record, or `null` if not found.
   */
  findById(id: string): Promise<Category | null> {
    return this.prisma.category.findUnique({ where: { id } });
  }

  /**
   * Finds a category by its unique slug.
   *
   * @param slug - URL slug.
   * @returns Matching category record, or `null` if not found.
   */
  findBySlug(slug: string): Promise<Category | null> {
    return this.prisma.category.findUnique({ where: { slug } });
  }

  /**
   * Fetches multiple categories by their IDs.
   *
   * @param ids - List of category IDs.
   * @returns Matching category records.
   */
  findByIds(ids: string[]): Promise<Category[]> {
    return this.prisma.category.findMany({ where: { id: { in: ids } } });
  }

  /**
   * Inserts a new category row.
   *
   * @param data - Category creation fields.
   * @returns Created category record.
   */
  create(data: { name: string; slug: string; sortOrder: number }): Promise<Category> {
    return this.prisma.category.create({ data });
  }

  /**
   * Updates an existing category row.
   *
   * @param id - Category ID.
   * @param data - Fields to update.
   * @returns Updated category record.
   */
  update(id: string, data: Partial<{ name: string; slug: string; sortOrder: number }>): Promise<Category> {
    return this.prisma.category.update({ where: { id }, data });
  }

  /**
   * Deletes a category row by ID.
   *
   * @param id - Category ID.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.category.delete({ where: { id } });
  }
}
