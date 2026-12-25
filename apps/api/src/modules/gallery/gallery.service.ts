import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type AdminGalleryQuery,
  CACHE_TAGS,
  type GalleryAdminDto,
  type GalleryCountsDto,
  type GalleryCreate,
  type GalleryMineDto,
  type GalleryModerate,
  type GalleryPostDto,
  type GalleryQuery,
  GALLERY_STATUSES,
  type GalleryStatus,
  MAX_PENDING_GALLERY_POSTS,
  type MeDto,
  type Paginated,
  type UploadRequest,
  type UploadTicketDto,
  type UserAdminDto,
} from '@cva/shared';
import type { GalleryPost, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { PRIVATE_PREFIX, toPrivateKey, toPublicKey } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { MediaService } from '../media/media.service.js';
import { ProductsService } from '../products/products.service.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class GalleryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    where: Prisma.GalleryPostWhereInput,
    page: number,
    pageSize: number,
  ): Promise<{ rows: GalleryPost[]; total: number }> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.galleryPost.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.galleryPost.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string): Promise<GalleryPost | null> {
    return this.prisma.galleryPost.findUnique({ where: { id } });
  }

  count(where: Prisma.GalleryPostWhereInput): Promise<number> {
    return this.prisma.galleryPost.count({ where });
  }

  async countByStatus(): Promise<GalleryCountsDto> {
    const groups = await this.prisma.galleryPost.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(GALLERY_STATUSES.map((s) => [s, 0])) as GalleryCountsDto;
    for (const group of groups) counts[group.status] = group._count._all;
    return counts;
  }

  async countByUser(): Promise<Map<string, number>> {
    const groups = await this.prisma.galleryPost.groupBy({ by: ['userId'], _count: { _all: true } });
    return new Map(groups.map((group) => [group.userId, group._count._all]));
  }

  create(data: { userId: string; productId: string; imagePath: string; caption: string }): Promise<GalleryPost> {
    return this.prisma.galleryPost.create({ data });
  }

  /**
   * Updates only if the row still matches what was read; otherwise Prisma throws P2025.
   * Checking the path alone is not enough: rejecting a pending post does not move the file.
   */
  setStatus(
    id: string,
    status: GalleryStatus,
    expected: Pick<GalleryPost, 'imagePath' | 'moderatedAt'>,
    imagePath: string,
  ): Promise<GalleryPost> {
    return this.prisma.galleryPost.update({
      where: { id, imagePath: expected.imagePath, moderatedAt: expected.moderatedAt },
      data: { status, moderatedAt: new Date(), imagePath },
    });
  }

  delete(id: string): Promise<GalleryPost> {
    return this.prisma.galleryPost.delete({ where: { id } });
  }
}

/**
 * Customer gallery. Core rule: nothing is published without owner approval.
 * Every new photo enters as "pending" in private storage; only approved ones live in public storage.
 */
@Injectable()
export class GalleryService {
  private readonly logger = new Logger(GalleryService.name);

  constructor(
    private readonly repository: GalleryRepository,
    private readonly media: MediaService,
    private readonly products: ProductsService,
    private readonly users: UsersService,
    private readonly webCache: WebCacheService,
  ) {}

  // ---------- Public ----------

  async listApproved(query: GalleryQuery): Promise<Paginated<GalleryPostDto>> {
    // The NOT filter is a safeguard: a private path must never leak from a public endpoint.
    const where: Prisma.GalleryPostWhereInput = {
      status: 'approved',
      NOT: { imagePath: { startsWith: PRIVATE_PREFIX } },
    };
    if (query.productId) where.productId = query.productId;
    if (query.category) {
      where.productId = { in: await this.products.publishedIdsByCategorySlug(query.category) };
    }
    const { rows, total } = await this.repository.findPage(where, query.page, query.pageSize);
    return { items: await this.toDtos(rows), total, page: query.page, pageSize: query.pageSize };
  }

  // ---------- Signed-in customer ----------

  createUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    return this.media.createImageUpload(user, request);
  }

  async create(user: MeDto, input: GalleryCreate): Promise<GalleryMineDto> {
    if (!(await this.products.isPublished(input.productId))) {
      throw new BadRequestException('Ese mueble no está en el catálogo');
    }
    // Anti-spam limit: cap pending photos awaiting review per user.
    const pending = await this.repository.count({ userId: user.id, status: 'pending' });
    if (pending >= MAX_PENDING_GALLERY_POSTS) {
      throw new BadRequestException(
        `Ya tenés ${pending} fotos esperando revisión. Cuando las revisemos vas a poder subir más`,
      );
    }
    const imagePath = await this.media.ingestImage(user, input.key, toPrivateKey('gallery'));
    let row: GalleryPost;
    try {
      row = await this.repository.create({
        userId: user.id,
        productId: input.productId,
        imagePath,
        caption: input.caption,
      });
    } catch (error) {
      await this.media.removeFile(imagePath);
      throw error;
    }
    const [dto] = await this.toDtos([row]);
    return { ...dto, status: row.status };
  }

  async listMine(user: MeDto): Promise<GalleryMineDto[]> {
    const { rows } = await this.repository.findPage({ userId: user.id }, 1, 50);
    const dtos = await this.toDtos(rows);
    return dtos.map((dto, index) => ({ ...dto, status: rows[index].status }));
  }

  /** The uploader can delete their own photo in any status. */
  async deleteOwn(user: MeDto, id: string): Promise<void> {
    const row = await this.getOrFail(id);
    // 404 instead of 403: no need to reveal that another user's photo exists.
    if (row.userId !== user.id) throw new NotFoundException('La foto no existe');
    await this.remove(row);
  }

  // ---------- Owner ----------

  async adminList(query: AdminGalleryQuery): Promise<Paginated<GalleryAdminDto>> {
    const { rows, total } = await this.repository.findPage(
      { status: query.status },
      query.page,
      query.pageSize,
    );
    const dtos = await this.toDtos(rows);
    const authors = await this.users.findByIds(rows.map((row) => row.userId));
    return {
      items: dtos.map((dto, index) => ({
        ...dto,
        status: rows[index].status,
        authorEmail: authors.get(rows[index].userId)?.email ?? '',
        moderatedAt: rows[index].moderatedAt?.toISOString() ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  counts(): Promise<GalleryCountsDto> {
    return this.repository.countByStatus();
  }

  /**
   * Storage location follows status: public when approved, private otherwise.
   * Order: copy, save the new path, then delete the original, so the database
   * never points to a missing file.
   */
  async moderate(id: string, input: GalleryModerate): Promise<void> {
    const row = await this.getOrFail(id);
    const from = row.imagePath;
    const approving = input.status === 'approved';
    const to = approving ? toPublicKey(from) : toPrivateKey(from);
    if (to !== from) await this.media.copyImage(from, to);
    try {
      await this.repository.setStatus(id, input.status, row, to);
    } catch (error) {
      if (to !== from) await this.removeUnusedCopy(id, to);
      if ((error as { code?: string }).code === 'P2025') {
        throw new ConflictException('La foto cambió mientras la moderabas. Recargá e intentá de nuevo.');
      }
      throw error;
    }
    // Before deleting: the DB row already changed, even if file deletion fails.
    this.webCache.revalidate(CACHE_TAGS.gallery);
    // When unpublishing, delete the public copy even if the row was already private:
    // this lets a retry clean up a previously failed deletion.
    if (!approving) await this.media.removePublicFile(toPublicKey(from));
    else if (to !== from) await this.media.removeFile(from);
  }

  async delete(id: string): Promise<void> {
    await this.remove(await this.getOrFail(id));
  }

  /** User list for the admin panel, including how many photos each user uploaded. */
  async usersWithCounts(): Promise<UserAdminDto[]> {
    const [users, counts] = await Promise.all([this.users.list(), this.repository.countByUser()]);
    return users.map((user) => ({ ...user, galleryPosts: counts.get(user.id) ?? 0 }));
  }

  // ---------- Internal ----------

  private async remove(row: GalleryPost): Promise<void> {
    // Use the path from the deleted row: it may have changed during concurrent moderation.
    const { imagePath } = await this.repository.delete(row.id);
    // Remove both locations: if hiding failed to remove the public copy,
    // deleting the photo from "Hidden" must still clean it up.
    await Promise.all([this.media.removeFile(toPublicKey(imagePath)), this.media.removeFile(toPrivateKey(imagePath))]);
    this.webCache.revalidate(CACHE_TAGS.gallery);
  }

  /** Deletes the copy from a failed moderation attempt unless the row is now using it. */
  private async removeUnusedCopy(id: string, key: string): Promise<void> {
    let current: GalleryPost | null;
    try {
      current = await this.repository.findById(id);
    } catch (error) {
      // Without knowing the row's state, prefer an extra file over a broken photo.
      this.logger.warn(`No se pudo revisar la foto ${id}, queda la copia ${key}: ${(error as Error).message}`);
      return;
    }
    if (current?.imagePath !== key) await this.media.removeFile(key);
  }

  private async getOrFail(id: string): Promise<GalleryPost> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('La foto no existe');
    return row;
  }

  private async toDtos(rows: GalleryPost[]): Promise<GalleryPostDto[]> {
    const productIds = rows.map((row) => row.productId).filter((id): id is string => !!id);
    const [products, authors] = await Promise.all([
      this.products.refs(productIds),
      this.users.findByIds(rows.map((row) => row.userId)),
    ]);
    const urls = await Promise.all(rows.map((row) => this.media.readUrl(row.imagePath)));
    return rows.map((row, index) => {
      const author = authors.get(row.userId);
      return {
        id: row.id,
        imageUrl: urls[index],
        caption: row.caption,
        // First name only: no need to display a customer's last name.
        authorName: (author?.displayName ?? 'Cliente').split(' ')[0],
        authorAvatarUrl: author?.avatarUrl ?? null,
        product: row.productId ? (products.get(row.productId) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }
}
