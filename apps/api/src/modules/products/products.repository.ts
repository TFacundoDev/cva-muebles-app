import { Injectable } from '@nestjs/common';
import type { Prisma, Product } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

/** Prisma filter input type for querying products. */
export type ProductWhere = Prisma.ProductWhereInput;
/** Persistence payload type for creating or updating products. */
export type ProductData = Omit<Prisma.ProductUncheckedCreateInput, 'id' | 'createdAt' | 'updatedAt'>;

/** Repository encapsulating Prisma persistence for catalog products. */
@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Queries a paginated slice of products along with total matching count.
   *
   * @param where - Prisma filter criteria.
   * @param page - 1-based page number.
   * @param pageSize - Maximum rows per page.
   * @returns Matching product rows and total count.
   */
  async findPage(where: ProductWhere, page: number, pageSize: number): Promise<{ rows: Product[]; total: number }> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { rows, total };
  }

  /**
   * Finds all products matching the given filter.
   *
   * @param where - Prisma filter criteria.
   * @returns Matching product records.
   */
  findMany(where: ProductWhere): Promise<Product[]> {
    return this.prisma.product.findMany({ where });
  }

  /**
   * Finds a product by primary key.
   *
   * @param id - Product ID.
   * @returns Matching product record, or `null` if not found.
   */
  findById(id: string): Promise<Product | null> {
    return this.prisma.product.findUnique({ where: { id } });
  }

  /**
   * Finds a product by its unique URL slug.
   *
   * @param slug - Product slug.
   * @returns Matching product record, or `null` if not found.
   */
  findBySlug(slug: string): Promise<Product | null> {
    return this.prisma.product.findUnique({ where: { slug } });
  }

  /**
   * Collects and sorts distinct wood names across all published products.
   *
   * @returns Sorted array of wood names using Spanish locale collation.
   */
  async publishedWoods(): Promise<string[]> {
    const rows = await this.prisma.product.findMany({
      where: { status: 'published' },
      select: { woods: true },
    });
    return [...new Set(rows.flatMap((row) => row.woods))].sort((a, b) => a.localeCompare(b, 'es'));
  }

  /**
   * Inserts a new product row.
   *
   * @param data - Product creation data.
   * @returns Created product record.
   */
  create(data: ProductData): Promise<Product> {
    return this.prisma.product.create({ data });
  }

  /**
   * Updates an existing product row.
   *
   * @param id - Product ID.
   * @param data - Partial product fields to update.
   * @returns Updated product record.
   */
  update(id: string, data: Partial<ProductData>): Promise<Product> {
    return this.prisma.product.update({ where: { id }, data });
  }

  /**
   * Deletes a product row by ID.
   *
   * @param id - Product ID.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.product.delete({ where: { id } });
  }
}
