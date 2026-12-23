const MARQUEE_ITEMS = [
  'MADERA MACIZA',
  'FOTOS REALES DEL TALLER',
  'VISTA 3D',
  'PROBALO EN TU CASA (AR)',
  'FABRICACIÓN ARTESANAL',
];

function MarqueeTrack({ hidden = false }: { hidden?: boolean }) {
  return (
    <div
      className="flex shrink-0 items-center gap-6 pr-6 text-[11px] font-semibold uppercase tracking-[0.16em]"
      aria-hidden={hidden || undefined}
    >
      {MARQUEE_ITEMS.map((item) => (
        <span key={item} className="inline-flex items-center gap-6 whitespace-nowrap">
          <span>{item}</span>
          <span className="text-[#d07a56]" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </div>
  );
}

/** Banda continua con los diferenciales del taller. Se pausa al pasar el mouse. */
export function StoreMarquee() {
  return (
    <div className="overflow-hidden border-y border-white/10 bg-ink py-2.5 text-[#f5efe6]">
      <div className="animate-marquee">
        <MarqueeTrack />
        <MarqueeTrack hidden />
      </div>
    </div>
  );
}
