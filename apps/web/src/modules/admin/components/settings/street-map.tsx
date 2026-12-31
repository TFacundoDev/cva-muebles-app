import { Icon } from '@/shared/ui/ui';

/**
 * Drawn riverside street map that stands in until the owner adds the real one.
 *
 * @returns Decorative illustration filling its positioned parent.
 */
export function StreetMap() {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <svg
        aria-hidden="true"
        viewBox="0 0 380 300"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full bg-tint"
      >
        <g className="fill-pine-soft">
          <path d="M214 176h62v52h-62zM38 236h58v64H38z" />
        </g>
        <g fill="none" stroke="#fff" strokeWidth={7}>
          <path d="M-10 170 390 118M-10 236 390 184M-10 302 390 250M-10 108 390 56" />
          <path d="M34 60 74 310M110 40l40 270M188 30l40 280M264 10l40 300M340 0l40 300" />
        </g>
        <path d="M-10 214 390 88" fill="none" className="stroke-honey-soft" strokeWidth={13} />
        <path
          d="M-10-10h400v32c-64 8-96 34-160 38S96 58 58 88 10 116-10 122z"
          className="fill-river-soft stroke-river/30"
          strokeWidth={2}
        />
        <g fill="none" className="stroke-river/35" strokeWidth={1.5} strokeLinecap="round">
          <path d="M40 30q10-6 20 0t20 0M150 18q10-6 20 0t20 0M262 14q10-6 20 0t20 0M18 66q8-5 16 0t16 0" />
        </g>
      </svg>
      <span className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-acc text-white shadow-md">
        <Icon name="pin" size={22} />
      </span>
    </div>
  );
}
