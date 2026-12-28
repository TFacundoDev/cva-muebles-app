import { Notice } from '@/shared/ui/ui';

/**
 * Floating save bar that stays reachable above the phone navigation. Shown only while
 * there are unsaved changes; afterwards it confirms the save.
 *
 * @returns Sticky bar, or nothing.
 */
export function SaveBar({
  formId,
  dirty,
  saving,
  saved,
  error,
}: {
  formId: string;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: string | null;
}) {
  if (!dirty && !saving && !saved) return null;
  return (
    <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 lg:bottom-5">
      {error && <Notice kind="error">{error}</Notice>}
      {dirty || saving ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-walnut py-2.5 pr-2.5 pl-4 text-white shadow-[0_10px_28px_rgba(31,27,24,0.35)] [&_:focus-visible]:outline-tint">
          <p className="flex min-w-0 items-center gap-2.5 text-[14px] leading-tight font-semibold">
            <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-full bg-[#e0a458]" />
            Cambios sin guardar
          </p>
          <button
            type="submit"
            form={formId}
            disabled={saving}
            className="btn min-h-11 flex-none border-white bg-white text-ink hover:bg-tint"
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      ) : (
        <Notice kind="ok">Cambios guardados.</Notice>
      )}
    </div>
  );
}
