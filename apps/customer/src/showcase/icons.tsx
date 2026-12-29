type P = { size?: number }
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const box = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true }) as const

export const IconBag = ({ size = 18 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="M5 8.5h14l-1 11.2a1.6 1.6 0 0 1-1.6 1.5H7.6A1.6 1.6 0 0 1 6 19.7z" />
    <path d="M8.7 11V7.2a3.3 3.3 0 0 1 6.6 0V11" />
  </svg>
)
export const IconMinus = ({ size = 16 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="M6 12h12" />
  </svg>
)
export const IconPlus = ({ size = 16 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="M12 6v12M6 12h12" />
  </svg>
)
export const IconLeft = ({ size = 18 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="M14.5 6 8.5 12l6 6" />
  </svg>
)
export const IconRight = ({ size = 18 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="m9.5 6 6 6-6 6" />
  </svg>
)
export const IconClose = ({ size = 18 }: P) => (
  <svg {...box(size)} {...line}>
    <path d="m7 7 10 10M17 7 7 17" />
  </svg>
)
export const IconCheck = ({ size = 18 }: P) => (
  <svg {...box(size)} {...line} strokeWidth={2.4}>
    <path className="cp-check" pathLength={1} d="m5.5 12.6 4.3 4.3 8.7-9.4" />
  </svg>
)
export const IconPin = ({ size = 24 }: P) => (
  <svg {...box(size)}>
    <path fill="currentColor" stroke="#fff2e2" strokeWidth={1.6} d="M12 22.2c-4.6-5-7-8.9-7-12.2a7 7 0 0 1 14 0c0 3.3-2.4 7.2-7 12.2z" />
    <circle cx="12" cy="10" r="2.5" fill="#fff2e2" />
  </svg>
)
