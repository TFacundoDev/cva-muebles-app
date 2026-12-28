'use client';

import type {
  CategoryDto,
  GalleryAdminDto,
  Paginated,
  ProductAdminSummaryDto,
  ProductStatus,
  StoreSettings,
} from '@cva/shared';
import { useState } from 'react';
import { useApiData } from '@/shared/auth/auth-context';
import type { IconName } from '@/shared/ui/ui';
import { ADMIN_PATHS, loadAllProducts } from '../services/admin.client';
import { productsHref } from '../utils/product-filters';
import { hasModel, hasModelError, lacksModel, lacksPhoto } from '../utils/product-predicates';
import { useAdminGallery } from './use-admin-gallery';

const SHOWCASE_LIMIT = 12;
const PENDING_PHOTOS_LIMIT = 4;
const RECENT_LIMIT = 5;

/** Headline number linking to the section where it is managed. */
export interface DashboardStat {
  id: 'published' | 'drafts' | 'with-3d' | 'pending-photos';
  icon: IconName;
  label: string;
  /** `null` when the source is unavailable, so a failure is not read as zero. */
  value: number | null;
  href: string;
}

/** Actionable row of the "to complete" list. */
export interface DashboardTask {
  id: 'model-errors' | 'drafts' | 'no-photo' | 'no-model' | 'whatsapp' | 'address' | 'hours';
  icon: IconName;
  label: string;
  /** Number of affected products, or `null` for store settings tasks. */
  count: number | null;
  href: string;
  tone: 'default' | 'error';
}

/** Number of products assigned to a category. */
export interface CategoryCount {
  id: string;
  name: string;
  count: number;
  /** Bar length relative to the largest category, from 0 to 100. */
  percent: number;
}

/**
 * Counts products by publication status.
 *
 * @param products - Catalog products.
 * @returns Totals per status, including statuses with no products.
 */
export function getStatusCounts(products: ProductAdminSummaryDto[]): Record<ProductStatus, number> {
  const counts: Record<ProductStatus, number> = { published: 0, draft: 0, hidden: 0 };
  for (const product of products) counts[product.status] += 1;
  return counts;
}

/**
 * Builds the headline number cards.
 *
 * @param products - Catalog products, or `null` when unavailable.
 * @param pendingPhotos - Photos awaiting moderation, or `null` when unavailable.
 * @returns Published, draft, 3D model and pending photo cards, in display order.
 */
export function getDashboardStats(
  products: ProductAdminSummaryDto[] | null,
  pendingPhotos: number | null,
): DashboardStat[] {
  const status = products && getStatusCounts(products);
  const card = (
    id: DashboardStat['id'],
    icon: IconName,
    label: string,
    value: number | null,
    href: string,
  ): DashboardStat => ({ id, icon, label, value, href });

  return [
    card('published', 'eye', 'Publicados', status?.published ?? null, productsHref({ estado: 'publicado' })),
    card('drafts', 'clock', 'Borradores', status?.draft ?? null, productsHref({ estado: 'borrador' })),
    card(
      'with-3d',
      'cube',
      'Con modelo 3D',
      products?.filter(hasModel).length ?? null,
      productsHref({ falta: 'con-modelo' }),
    ),
    card('pending-photos', 'camera', 'Fotos por revisar', pendingPhotos, '/admin/galeria'),
  ];
}

function byNewestUpdate(a: ProductAdminSummaryDto, b: ProductAdminSummaryDto): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

/**
 * Picks the published products displayed in the showroom.
 *
 * @param products - Catalog products.
 * @returns Up to 12 published products, featured first and then the most recently updated.
 */
export function getShowcaseProducts(products: ProductAdminSummaryDto[]): ProductAdminSummaryDto[] {
  return products
    .filter((product) => product.status === 'published')
    .sort((a, b) => Number(b.featured) - Number(a.featured) || byNewestUpdate(a, b))
    .slice(0, SHOWCASE_LIMIT);
}

/**
 * Picks the most recently updated products.
 *
 * @param products - Catalog products.
 * @returns Up to 5 products, newest first.
 */
export function getRecentProducts(products: ProductAdminSummaryDto[]): ProductAdminSummaryDto[] {
  return [...products].sort(byNewestUpdate).slice(0, RECENT_LIMIT);
}

/**
 * Builds the list of pending chores. A source that is not available contributes no tasks.
 *
 * @param products - Catalog products, or `null` when unavailable.
 * @param settings - Store settings, or `null` when unavailable.
 * @returns Applicable tasks in priority order.
 */
export function getDashboardTasks(
  products: ProductAdminSummaryDto[] | null,
  settings: StoreSettings | null,
): DashboardTask[] {
  const tasks: DashboardTask[] = [];

  const addProductTask = (
    task: Pick<DashboardTask, 'id' | 'icon' | 'label' | 'tone'>,
    matches: (product: ProductAdminSummaryDto) => boolean,
    filter: Parameters<typeof productsHref>[0],
  ) => {
    const affected = products?.filter(matches) ?? [];
    const [first] = affected;
    if (!first) return;
    const href = affected.length === 1 ? `/admin/productos/${first.id}` : productsHref(filter);
    tasks.push({ ...task, count: affected.length, href });
  };

  addProductTask({ id: 'model-errors', icon: 'alert', label: 'Modelos 3D con error', tone: 'error' }, hasModelError, {
    falta: 'con-error',
  });
  addProductTask(
    { id: 'drafts', icon: 'eye', label: 'Borradores por publicar', tone: 'default' },
    (product) => product.status === 'draft',
    { estado: 'borrador' },
  );
  addProductTask({ id: 'no-photo', icon: 'photo', label: 'Productos sin foto', tone: 'default' }, lacksPhoto, {
    falta: 'sin-foto',
  });
  addProductTask({ id: 'no-model', icon: 'cube', label: 'Productos sin modelo 3D', tone: 'default' }, lacksModel, {
    falta: 'sin-modelo',
  });

  if (settings) {
    const addSettingsTask = (id: DashboardTask['id'], icon: IconName, label: string, value: string) => {
      if (value) return;
      tasks.push({ id, icon, label, count: null, href: '/admin/ajustes', tone: 'default' });
    };
    addSettingsTask('whatsapp', 'phone', 'Falta el número de WhatsApp', settings.whatsappNumber);
    addSettingsTask('address', 'pin', 'Falta la dirección', settings.address);
    addSettingsTask('hours', 'clock', 'Faltan los horarios', settings.hours);
  }

  return tasks;
}

/**
 * Counts products per category, keeping empty categories.
 *
 * @param categories - Store categories.
 * @param products - Catalog products.
 * @returns Categories sorted by product count, largest first.
 */
export function getCategoryBreakdown(categories: CategoryDto[], products: ProductAdminSummaryDto[]): CategoryCount[] {
  const counted = categories.map((category) => ({
    id: category.id,
    name: category.name,
    count: products.filter((product) => product.category.id === category.id).length,
  }));
  const max = Math.max(1, ...counted.map((category) => category.count));
  return counted
    .sort((a, b) => b.count - a.count)
    .map((category) => ({ ...category, percent: (category.count / max) * 100 }));
}

/**
 * Loads every data source of the dashboard and derives what each section displays.
 * Derived values are `null` while their source is unavailable, so a failed request
 * is never mistaken for an empty result.
 *
 * @returns Source states, derived section data and gallery moderation actions.
 */
export function useAdminDashboard() {
  const gallery = useAdminGallery();
  const products = useApiData<Paginated<ProductAdminSummaryDto>>(ADMIN_PATHS.products(), loadAllProducts);
  const categories = useApiData<CategoryDto[]>(ADMIN_PATHS.categories);
  const settings = useApiData<StoreSettings>(ADMIN_PATHS.settings);
  const [moderating, setModerating] = useState<ReadonlySet<string>>(new Set());

  async function moderate(post: GalleryAdminDto, next: 'approved' | 'rejected') {
    setModerating((current) => new Set(current).add(post.id));
    await gallery.moderate(post, next);
    setModerating((current) => new Set([...current].filter((id) => id !== post.id)));
  }

  const items = products.data?.items ?? null;
  const pendingTotal = gallery.counts.data?.pending ?? gallery.posts.data?.total ?? null;
  const tasks = getDashboardTasks(items, settings.data);
  const allDone = Boolean(items && settings.data) && !products.error && !settings.error && tasks.length === 0;

  return {
    stats: getDashboardStats(items, pendingTotal),
    products: {
      loading: products.loading,
      error: products.error,
      hasProducts: Boolean(items?.length),
      showcase: items && getShowcaseProducts(items),
      recent: items && getRecentProducts(items),
    },
    tasks: { items: tasks, allDone, loading: settings.loading, error: settings.error },
    categories: {
      loading: categories.loading,
      error: categories.error,
      breakdown: items && categories.data && getCategoryBreakdown(categories.data, items),
    },
    photos: {
      loading: gallery.posts.loading,
      items: gallery.posts.data?.items.slice(0, PENDING_PHOTOS_LIMIT) ?? null,
      total: pendingTotal ?? 0,
      loadError: gallery.posts.error ?? gallery.counts.error,
      moderationError: gallery.error,
      moderating,
      moderate,
    },
  };
}
