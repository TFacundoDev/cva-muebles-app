import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/ui/ui';
import { WoodGrain } from '../shell/wood-grain';

const TONES = {
  oak: 'bg-oak',
  pine: 'bg-pine',
  brick: 'bg-acc-dark',
  ink: 'bg-ink',
} as const;

/**
 * One group of settings: fields, plus a sample of how customers see them on a wood-toned
 * panel. The panel sits beside the fields on wide screens and below them on phones.
 *
 * @returns Titled card.
 */
export function SettingsCard({
  title,
  icon,
  tone,
  missing,
  preview,
  children,
}: {
  title: string;
  icon: IconName;
  tone: keyof typeof TONES;
  /** Short note about an empty setting that customers would notice, such as "Sin mapa". */
  missing?: string | false;
  preview: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-4 p-4 md:p-6">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl text-white ${TONES[tone]}`}>
            <Icon name={icon} size={20} />
          </span>
          <h2 className="min-w-0 text-[21px]">{title}</h2>
          {missing && (
            <span className="ml-auto flex-none rounded-full bg-honey-soft px-2.5 py-1 text-[13px] font-semibold text-honey-ink">
              {missing}
            </span>
          )}
        </div>
        {children}
      </div>
      <div className={`relative flex min-w-0 flex-col overflow-hidden ${TONES[tone]}`}>
        <WoodGrain className="opacity-[0.1]" />
        <div className="relative flex min-w-0 flex-1 flex-col">{preview}</div>
      </div>
    </section>
  );
}
