'use client';

import Link from 'next/link';
import { Notice, Spinner } from '@/shared/ui/ui';
import { CategoryBreakdown } from '../components/dashboard/category-breakdown';
import { PendingPhotos } from '../components/dashboard/pending-photos';
import { RecentProducts } from '../components/dashboard/recent-products';
import { Showroom } from '../components/dashboard/showroom';
import { StatCards } from '../components/dashboard/stat-cards';
import { TaskList } from '../components/dashboard/task-list';
import { useAdminDashboard } from '../hooks/use-admin-dashboard';

/**
 * Dashboard overview: headline numbers, catalog showroom, pending chores and recent activity.
 *
 * @returns Page header followed by the dashboard sections.
 */
export function AdminDashboardView() {
  const { stats, products, photos, tasks, categories } = useAdminDashboard();

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 text-[34px] md:text-[40px]">Resumen</h1>
        <Link href="/admin/productos/nuevo" className="btn btn-primary min-h-11 flex-none">
          Nuevo producto
        </Link>
      </div>

      {products.loading ? (
        <Spinner />
      ) : (
        <>
          {products.error && <Notice kind="error">No se pudieron cargar los productos. {products.error}</Notice>}
          <StatCards stats={stats} />
          {products.showcase && <Showroom products={products.showcase} hasProducts={products.hasProducts} />}

          <PendingPhotos
            photos={photos.items}
            total={photos.total}
            loading={photos.loading}
            loadError={photos.loadError}
            moderationError={photos.moderationError}
            moderating={photos.moderating}
            onModerate={(post, next) => void photos.moderate(post, next)}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
            <div className="flex min-w-0 flex-col gap-6">
              <TaskList tasks={tasks.items} allDone={tasks.allDone} loading={tasks.loading} error={tasks.error} />
              {(products.recent || categories.error) && (
                <CategoryBreakdown
                  categories={categories.breakdown}
                  loading={categories.loading}
                  error={categories.error}
                />
              )}
            </div>
            {products.recent && <RecentProducts products={products.recent} />}
          </div>
        </>
      )}
    </>
  );
}
