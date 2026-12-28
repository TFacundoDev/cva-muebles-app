import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import type { DashboardStat } from '../../hooks/use-admin-dashboard';

const BLOCK_STYLES: Record<DashboardStat['id'], string> = {
  published: 'bg-walnut text-white',
  drafts: 'border border-line bg-white text-ink',
  'with-3d': 'bg-oak text-white',
  'pending-photos': 'bg-acc text-white',
};

/**
 * Headline numbers as solid wood-toned blocks, two per row on phones.
 *
 * @returns One linked card per stat, showing a dash when its value is unavailable.
 */
export function StatCards({ stats }: { stats: DashboardStat[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {stats.map((stat) => (
        <li key={stat.id} className="min-w-0">
          <Link
            href={stat.href}
            className={`relative flex h-full min-h-[108px] flex-col justify-between gap-2 overflow-hidden rounded-2xl p-4 transition hover:outline-2 hover:outline-offset-2 hover:outline-ink hover:brightness-110 focus-visible:outline-[3px] focus-visible:outline-ink ${BLOCK_STYLES[stat.id]}`}
          >
            <Icon name={stat.icon} size={88} className="pointer-events-none absolute -bottom-4 -right-4 opacity-20" />
            <span className="relative font-serif text-[40px] font-semibold leading-none tabular-nums">
              {stat.value ?? '—'}
            </span>
            <span className="relative text-[15px] font-semibold leading-tight">{stat.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
