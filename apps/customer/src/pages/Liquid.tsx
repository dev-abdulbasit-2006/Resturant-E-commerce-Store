/** Glossy liquid edges, drawn to match the computer version. */

const DRIP = "M0 0H400V34C382 30 378 88 362 92S346 40 328 42S316 138 294 140S274 52 250 48S232 96 214 96S198 30 176 34S160 120 138 122S118 46 96 44S82 80 66 80S46 26 28 30S10 62 0 58Z";

export function Drip({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 400 160" preserveAspectRatio="none" className="block h-full w-full overflow-visible" style={{ filter: "drop-shadow(0 12px 10px rgb(90 30 0 / .35))" }}>
      <defs>
        <linearGradient id="sauce-shade" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#000" stopOpacity="0" /><stop offset=".45" stopColor="#ff9a2a" stopOpacity=".35" /><stop offset="1" stopColor="#3a0d00" stopOpacity=".55" />
        </linearGradient>
      </defs>
      <path d={DRIP} fill={color} />
      <path d={DRIP} fill="url(#sauce-shade)" />
      {/* light catching the wet edge */}
      <g fill="none" stroke="#fff" strokeLinecap="round" opacity=".55" strokeWidth="3">
        <path d="M356 76q4 10 10 8M286 118q4 16 14 12M130 102q4 14 12 12M208 82q5 8 10 4M60 68q5 6 10 3" />
      </g>
    </svg>
  );
}

const WAVE = "M0 70C50 10 90 10 140 62S230 120 290 68S380 6 430 56S520 118 580 70S670 12 720 58S770 90 800 70";

/** Twice as wide as the screen so it can slide sideways while it rises. */
export function ChocoWave() {
  return (
    <svg viewBox="0 0 800 160" preserveAspectRatio="none" className="block h-full w-full" style={{ filter: "drop-shadow(0 -8px 10px rgb(40 10 0 / .35))" }}>
      <defs>
        <linearGradient id="choco" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#c98552" /><stop offset=".3" stopColor="#7a3a18" /><stop offset=".75" stopColor="#4a1e0b" /><stop offset="1" stopColor="#35150a" />
        </linearGradient>
      </defs>
      <path d={`${WAVE}V160H0Z`} fill="url(#choco)" />
      <g fill="none" strokeLinecap="round">
        <path d={WAVE} stroke="#fff" strokeWidth="3" opacity=".35" transform="translate(0 6)" />
        <path d={WAVE} stroke="#f6dcc0" strokeWidth="11" opacity=".85" transform="translate(14 34)" />
        <path d={WAVE} stroke="#e8b98a" strokeWidth="6" opacity=".7" transform="translate(-10 62)" />
      </g>
    </svg>
  );
}
