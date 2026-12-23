/**
 * Fondo decorativo de carpintería y muebles en trazo fino editorial.
 * Acompaña la pantalla de ingreso al panel sin competir con el formulario.
 */
export function FurnitureBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* Gradientes radiales cálidos en la paleta arena/madera del sitio */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 42%, rgba(255, 252, 247, 0.85) 0%, rgba(245, 239, 230, 0.4) 55%, rgba(234, 223, 207, 0.72) 100%)',
        }}
      />
      <div
        className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(138, 74, 40, 0.22) 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-28 -right-24 h-[460px] w-[460px] rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(107, 88, 72, 0.24) 0%, transparent 70%)' }}
      />

      {/* Ilustración vectorial de mobiliario para DESKTOP (laterales + plano completo) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 hidden h-full w-full opacity-[0.22] md:block"
        style={{ color: '#6b452c' }}
      >
        <defs>
          <pattern id="workshop-grid" width="72" height="72" patternUnits="userSpaceOnUse">
            <path d="M 72 0 L 0 0 0 72" stroke="#8c6244" strokeWidth="0.6" strokeOpacity="0.28" />
            <circle cx="0" cy="0" r="1.2" fill="#8c6244" fillOpacity="0.32" />
          </pattern>
        </defs>

        {/* Grilla arquitectónica sutil */}
        <rect width="1440" height="900" fill="url(#workshop-grid)" />

        {/* Línea de suelo / horizonte del taller */}
        <path d="M 0 742 H 1440" stroke="currentColor" strokeWidth="1.2" strokeDasharray="8 6" strokeOpacity="0.7" />
        <path d="M 0 750 H 1440" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.35" />

        {/* Marcas de escuadra en esquinas del plano */}
        <g stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6">
          <path d="M 48 86 V 48 H 86" />
          <path d="M 1354 48 H 1392 V 86" />
          <path d="M 48 814 V 852 H 86" />
          <path d="M 1354 852 H 1392 V 814" />
        </g>

        {/* --- IZQUIERDA: Lámpara colgante, mesa de comedor y dos sillas --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Lámpara colgante sobre la mesa */}
          <path d="M 278 0 V 210" strokeWidth="1.3" />
          <path d="M 236 254 C 236 226 254 210 278 210 C 302 210 320 226 320 254 Z" strokeWidth="1.6" />
          <path d="M 268 254 C 268 260 288 260 288 254" strokeWidth="1.2" />
          <path d="M 244 246 H 312" strokeWidth="0.8" strokeOpacity="0.6" />

          {/* Cuadro / lámina de ensamble en pared izquierda */}
          <rect x="92" y="182" width="118" height="148" rx="4" strokeWidth="1.3" />
          <rect x="104" y="194" width="94" height="124" rx="2" strokeWidth="0.8" strokeOpacity="0.65" />
          {/* Detalle cola de milano */}
          <path d="M 122 256 H 180 M 151 224 V 288" strokeWidth="0.9" strokeDasharray="3 3" strokeOpacity="0.7" />
          <path d="M 131 242 L 171 242 L 163 270 L 139 270 Z" strokeWidth="1.1" />

          {/* Silla izquierda (vista lateral/3/4) */}
          <g strokeWidth="1.7">
            <path d="M 78 522 L 88 742" />
            <path d="M 178 608 L 172 742" />
            <path d="M 83 608 H 186" />
            <path d="M 86 616 H 176" strokeWidth="1.1" />
            <path d="M 88 678 H 174" strokeWidth="1.2" />
            <path d="M 74 522 C 74 502 82 492 98 492 L 106 492 L 114 608" />
            <path d="M 81 540 H 109" strokeWidth="1.1" />
            <path d="M 83 564 H 111" strokeWidth="1.1" />
          </g>

          {/* Mesa de comedor de madera maciza */}
          <g strokeWidth="1.9">
            {/* Tapa */}
            <rect x="148" y="544" width="292" height="18" rx="3" />
            {/* Faldón */}
            <path d="M 166 562 H 422 V 592 H 166 Z" strokeWidth="1.3" />
            {/* Vetas / detalle sutil en tapa */}
            <path d="M 168 553 H 286 M 304 553 H 418" strokeWidth="0.8" strokeOpacity="0.55" />
            {/* Patas cónicas */}
            <path d="M 178 592 L 170 742" />
            <path d="M 192 592 L 184 742" strokeWidth="1.2" />
            <path d="M 410 592 L 418 742" />
            <path d="M 396 592 L 404 742" strokeWidth="1.2" />
            {/* Travesaño inferior */}
            <path d="M 182 698 H 406" strokeWidth="1.1" strokeOpacity="0.7" />
          </g>

          {/* Objeto sobre la mesa (florero + rama) */}
          <g strokeWidth="1.3">
            <path d="M 278 544 L 282 512 C 282 504 294 504 294 512 L 298 544" />
            <path d="M 288 506 C 288 486 300 474 312 466" strokeWidth="1.1" />
            <path d="M 294 490 C 304 488 310 492 308 498 C 300 498 296 495 294 490 Z" strokeWidth="1" />
            <path d="M 286 496 C 276 490 272 480 276 474 C 284 478 287 486 286 496 Z" strokeWidth="1" />
          </g>

          {/* Cotas arquitectónicas debajo de la mesa */}
          <g strokeWidth="0.9" strokeOpacity="0.65">
            <path d="M 148 776 H 440" />
            <path d="M 148 768 V 784 M 440 768 V 784" />
            <path d="M 178 772 V 780 M 410 772 V 780" />
          </g>
        </g>

        {/* --- ARRIBA DERECHA: Repisa flotante con cerámicas --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 960 226 H 1210" strokeWidth="2.1" />
          <path d="M 960 226 V 238 H 1210 V 226" strokeWidth="1.1" />
          <path d="M 992 238 V 262 M 1178 238 V 262" strokeWidth="1.3" />
          {/* Libros apoyados */}
          <rect x="984" y="164" width="16" height="62" rx="1.5" strokeWidth="1.2" />
          <rect x="1002" y="152" width="18" height="74" rx="1.5" strokeWidth="1.2" />
          <path d="M 1024 170 L 1044 166 L 1054 226 L 1034 226 Z" strokeWidth="1.2" />
          {/* Cuenco / vasija */}
          <path d="M 1118 226 C 1106 218 1104 198 1116 190 H 1144 C 1156 198 1154 218 1142 226" strokeWidth="1.3" />
          <path d="M 1122 190 C 1122 178 1138 178 1138 190" strokeWidth="1.1" />
        </g>

        {/* --- DERECHA: Estantería alta y aparador (credenza) --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Aparador de diseño nórdico / madera */}
          <g strokeWidth="1.8">
            <rect x="986" y="556" width="286" height="122" rx="4" />
            {/* Puertas corredizas / batientes */}
            <line x1="1081" y1="556" x2="1081" y2="678" strokeWidth="1.4" />
            <line x1="1176" y1="556" x2="1176" y2="678" strokeWidth="1.4" />
            {/* Varillado fino en puerta central */}
            <g strokeWidth="0.85" strokeOpacity="0.65">
              <line x1="1095" y1="566" x2="1095" y2="668" />
              <line x1="1107" y1="566" x2="1107" y2="668" />
              <line x1="1119" y1="566" x2="1119" y2="668" />
              <line x1="1131" y1="566" x2="1131" y2="668" />
              <line x1="1143" y1="566" x2="1143" y2="668" />
              <line x1="1155" y1="566" x2="1155" y2="668" />
              <line x1="1167" y1="566" x2="1167" y2="668" />
            </g>
            {/* Tiradores */}
            <line x1="1065" y1="604" x2="1065" y2="630" strokeWidth="1.8" />
            <line x1="1192" y1="604" x2="1192" y2="630" strokeWidth="1.8" />
            {/* Patas abiertas en ángulo */}
            <path d="M 1018 678 L 1004 742" />
            <path d="M 1032 678 L 1020 742" strokeWidth="1.2" />
            <path d="M 1240 678 L 1254 742" />
            <path d="M 1226 678 L 1238 742" strokeWidth="1.2" />
            <path d="M 1018 696 H 1240" strokeWidth="1" strokeOpacity="0.6" />
          </g>

          {/* Lámpara de mesa sobre el aparador */}
          <g strokeWidth="1.3">
            <path d="M 1212 556 H 1236" strokeWidth="1.6" />
            <path d="M 1224 556 V 512" />
            <path d="M 1200 512 L 1210 476 H 1238 L 1248 512 Z" />
          </g>

          {/* Estantería / biblioteca alta a la extrema derecha */}
          <g strokeWidth="1.6">
            <rect x="1296" y="294" width="112" height="448" rx="3" />
            <line x1="1296" y1="382" x2="1408" y2="382" />
            <line x1="1296" y1="472" x2="1408" y2="472" />
            <line x1="1296" y1="562" x2="1408" y2="562" />
            <line x1="1296" y1="652" x2="1408" y2="652" />
            {/* Objetos minimalistas en los estantes */}
            <rect x="1312" y="330" width="14" height="52" strokeWidth="1.1" />
            <rect x="1328" y="322" width="16" height="60" strokeWidth="1.1" />
            <circle cx="1376" cy="364" r="18" strokeWidth="1.1" />
            <path d="M 1316 472 V 438 C 1316 426 1344 426 1344 438 V 472" strokeWidth="1.2" />
            <rect x="1320" y="514" width="64" height="48" rx="2" strokeWidth="1.1" />
            <line x1="1320" y1="538" x2="1384" y2="538" strokeWidth="0.9" />
            <rect x="1312" y="600" width="16" height="52" strokeWidth="1.1" />
            <rect x="1332" y="612" width="14" height="40" strokeWidth="1.1" />
            <rect x="1350" y="596" width="18" height="56" strokeWidth="1.1" />
          </g>

          {/* Cotas debajo del aparador */}
          <g strokeWidth="0.9" strokeOpacity="0.65">
            <path d="M 986 776 H 1272" />
            <path d="M 986 768 V 784 M 1272 768 V 784" />
          </g>
        </g>

        {/* --- DETALLES SUTILES DE CARPINTERÍA: Sillón mínimo abajo centro-izq --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.65" strokeWidth="1.2">
          {/* Arco guía de compás en el fondo */}
          <circle cx="720" cy="450" r="360" strokeDasharray="4 10" strokeWidth="0.9" strokeOpacity="0.4" />
          <circle cx="720" cy="450" r="465" strokeDasharray="2 12" strokeWidth="0.8" strokeOpacity="0.28" />
          {/* Ejes finos de simetría */}
          <path d="M 720 40 V 140 M 720 760 V 860" strokeOpacity="0.38" />
        </g>

        {/* --- SUPERIOR IZQUIERDA: Detalle de silla/taburete en planta o boceto --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1" strokeOpacity="0.65">
          <path d="M 412 138 H 502" />
          <path d="M 424 138 L 414 218" />
          <path d="M 490 138 L 500 218" />
          <path d="M 419 188 H 495" />
          <path d="M 422 138 V 126 C 422 120 492 120 492 126 V 138" />
        </g>
      </svg>

      {/* Ilustración vectorial de mobiliario para CELULAR (franja superior e inferior visibles) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 840"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-[0.21] md:hidden"
        style={{ color: '#6b452c' }}
      >
        <defs>
          <pattern id="workshop-grid-mobile" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" stroke="#8c6244" strokeWidth="0.6" strokeOpacity="0.28" />
            <circle cx="0" cy="0" r="1.1" fill="#8c6244" fillOpacity="0.32" />
          </pattern>
        </defs>
        <rect width="420" height="840" fill="url(#workshop-grid-mobile)" />

        {/* --- FRANJA SUPERIOR: Lámpara colgante, repisa flotante y cuadro --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Lámpara colgante */}
          <path d="M 96 0 V 66" strokeWidth="1.5" />
          <path d="M 60 100 C 60 76 76 66 96 66 C 116 66 132 76 132 100 Z" strokeWidth="1.6" />
          <path d="M 88 100 C 88 106 104 106 104 100" strokeWidth="1.2" />

          {/* Repisa flotante con libros y vasija */}
          <path d="M 192 92 H 378" strokeWidth="2.2" />
          <path d="M 192 92 V 102 H 378 V 92" strokeWidth="1.1" />
          <path d="M 218 102 V 120 M 352 102 V 120" strokeWidth="1.3" />
          <rect x="216" y="42" width="14" height="50" rx="1.5" strokeWidth="1.3" />
          <rect x="233" y="32" width="16" height="60" rx="1.5" strokeWidth="1.3" />
          <path d="M 254 46 L 270 42 L 278 92 L 262 92 Z" strokeWidth="1.2" />
          <path d="M 314 92 C 304 84 302 68 312 62 H 336 C 346 68 344 84 334 92" strokeWidth="1.4" />
          <path d="M 318 62 C 318 52 330 52 330 62" strokeWidth="1.1" />

          {/* Línea de escuadra superior */}
          <path d="M 24 52 V 24 H 52 M 368 24 H 396 V 52" strokeWidth="1.2" strokeOpacity="0.65" />
        </g>

        {/* --- FRANJA INFERIOR: Mesa de comedor, silla y aparador --- */}
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Línea de suelo */}
          <path d="M 0 778 H 420" strokeWidth="1.3" strokeDasharray="7 5" strokeOpacity="0.7" />

          {/* Silla izquierda */}
          <g strokeWidth="1.7">
            <path d="M 30 662 L 38 778" />
            <path d="M 88 708 L 84 778" />
            <path d="M 34 708 H 92" />
            <path d="M 36 746 H 86" strokeWidth="1.2" />
            <path d="M 28 662 C 28 648 34 642 46 642 H 52 L 56 708" />
          </g>

          {/* Mesa de madera maciza */}
          <g strokeWidth="1.8">
            <rect x="100" y="676" width="152" height="12" rx="2.5" />
            <path d="M 110 688 H 242 V 706 H 110 Z" strokeWidth="1.2" />
            <path d="M 118 706 L 112 778" />
            <path d="M 234 706 L 240 778" />
            <path d="M 118 756 H 234" strokeWidth="1.1" strokeOpacity="0.7" />
            {/* Florero */}
            <path d="M 168 676 L 171 656 C 171 650 181 650 181 656 L 184 676" strokeWidth="1.3" />
            <path d="M 176 652 C 176 638 185 630 194 624" strokeWidth="1.1" />
          </g>

          {/* Aparador varillado a la derecha */}
          <g strokeWidth="1.7">
            <rect x="272" y="684" width="124" height="60" rx="3" />
            <line x1="313" y1="684" x2="313" y2="744" strokeWidth="1.3" />
            <line x1="355" y1="684" x2="355" y2="744" strokeWidth="1.3" />
            <g strokeWidth="0.9" strokeOpacity="0.7">
              <line x1="322" y1="690" x2="322" y2="738" />
              <line x1="330" y1="690" x2="330" y2="738" />
              <line x1="338" y1="690" x2="338" y2="738" />
              <line x1="346" y1="690" x2="346" y2="738" />
            </g>
            <path d="M 288 744 L 280 778 M 380 744 L 388 778" />
          </g>

          {/* Línea de escuadra inferior */}
          <path d="M 24 788 V 816 H 52 M 368 816 H 396 V 788" strokeWidth="1.2" strokeOpacity="0.65" />
        </g>
      </svg>
    </div>
  );
}
