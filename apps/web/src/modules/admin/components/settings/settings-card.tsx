import type { ReactNode } from 'react';

/**
 * One group of settings: fields, plus a sample of how customers see them. The sample
 * sits beside the fields on wide screens and below them on phones.
 *
 * @returns Titled card.
 */
export function SettingsCard({ title, preview, children }: { title: string; preview: ReactNode; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-4 p-4 md:p-5">
      <h2 className="text-[19px]">{title}</h2>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
        <div className="min-w-0">{preview}</div>
      </div>
    </section>
  );
}
