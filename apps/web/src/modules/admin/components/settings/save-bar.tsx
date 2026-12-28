import { Notice } from '@/shared/ui/ui';

/**
 * Save bar that stays reachable above the phone navigation. Shown only while there are
 * unsaved changes; afterwards it confirms the save.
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
    <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-col gap-2 border-t border-line bg-panel px-4 py-3 md:-mx-9 md:px-9 lg:bottom-0 lg:mx-0 lg:px-0">
      {error && <Notice kind="error">{error}</Notice>}
      {dirty || saving ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-semibold text-honey-ink">Cambios sin guardar</p>
          <button type="submit" form={formId} disabled={saving} className="btn btn-primary !min-h-11">
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      ) : (
        <Notice kind="ok">Cambios guardados.</Notice>
      )}
    </div>
  );
}
