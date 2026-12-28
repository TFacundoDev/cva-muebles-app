import { CvaLogo } from '@/shared/ui/cva-logo';
import { formatWhatsappNumber } from '../../utils/settings-form';

/**
 * Chat the customer opens from a product: store name, number, and the prefilled message.
 *
 * @returns Non-interactive sample.
 */
export function ChatPreview({
  name,
  number,
  message,
  logoUrl,
}: {
  name: string;
  number: string;
  message: string;
  logoUrl: string | null;
}) {
  return (
    <figure aria-label="Así llega el mensaje" className="flex flex-1 items-center px-5 py-6">
      <div className="w-full overflow-hidden rounded-2xl bg-tint shadow-[0_14px_28px_rgba(31,27,24,0.3)]">
        <div className="flex items-center gap-3 bg-wa-dark px-3.5 py-3 text-white">
          <CvaLogo logoUrl={logoUrl} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[15px] font-semibold">{name}</span>
            {number && <span className="truncate text-[13px] tabular-nums">{formatWhatsappNumber(number)}</span>}
          </span>
        </div>
        <div className="flex justify-end px-3.5 pt-5 pb-7">
          <p className="max-w-[92%] rounded-2xl rounded-tr-sm bg-[#dcefe2] px-3.5 py-2.5 text-[15px] break-words shadow-sm">
            {message || <span className="text-muted">Sin mensaje</span>}
          </p>
        </div>
      </div>
    </figure>
  );
}
