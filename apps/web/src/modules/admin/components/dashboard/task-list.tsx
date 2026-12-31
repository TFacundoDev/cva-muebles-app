import Link from 'next/link';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';
import type { DashboardTask } from '../../hooks/use-admin-dashboard';

const ERROR_CHIP = 'bg-white/70 text-[#7a1f14]';
const SETTINGS_CHIP = 'border border-line bg-tint text-ink';

const CHIP_STYLES: Record<DashboardTask['id'], string> = {
  'model-errors': ERROR_CHIP,
  drafts: 'bg-honey-soft text-honey-ink',
  'no-photo': 'bg-clay-soft text-acc',
  'no-model': 'bg-river-soft text-river',
  whatsapp: SETTINGS_CHIP,
  address: SETTINGS_CHIP,
  hours: SETTINGS_CHIP,
};

/**
 * Pending chores as full-width links, each leading to where it gets solved.
 *
 * @returns Task rows, an all-done state, or the loading and error states.
 */
export function TaskList({
  tasks,
  allDone,
  loading,
  error,
}: {
  tasks: DashboardTask[];
  allDone: boolean;
  loading: boolean;
  error: string | null;
}) {
  return (
    <section className="card flex min-w-0 flex-col gap-3 p-4 md:p-5">
      <h2 className="text-[22px]">Para completar</h2>
      {error && <Notice kind="error">No se pudieron cargar los datos del local. {error}</Notice>}

      {tasks.length > 0 && (
        <ul className="flex flex-col divide-y divide-line">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link
                href={task.href}
                className={`flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-[15px] ${
                  task.tone === 'error' ? 'bg-[#f8dad5] text-[#7a1f14]' : 'transition-colors hover:bg-tint'
                }`}
              >
                <span
                  className={`flex h-9 w-9 flex-none items-center justify-center rounded-[10px] ${CHIP_STYLES[task.id]}`}
                >
                  <Icon name={task.icon} size={18} />
                </span>
                <span className="min-w-0 flex-1">{task.label}</span>
                {task.count !== null && <span className="font-semibold tabular-nums">{task.count}</span>}
                <Icon name="right" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {loading && <Spinner />}
      {allDone && (
        <p className="flex items-center gap-2.5 text-[15px] text-muted">
          <Icon name="check" size={18} className="text-pine" /> Todo completo
        </p>
      )}
    </section>
  );
}
