/** The page is drawn at a fixed size and scaled as a whole. */
export const W = 1440
export const H = 810

/** Scroll positions: the first screen, the menu, the menu's last card, the café. */
export const Y_MENU = 810
export const Y_LAST = 1290
export const Y_LEAVE = 1370
export const MAX = 2200
export const STOPS = { home: 0, menu: Y_MENU, cafe: MAX } as const
export type StopId = keyof typeof STOPS

/** Menu cards: three fit across, the fourth slides in. */
export const CARD = { x: 72, y: 196, w: 416, h: 548, gap: 24 }
// five dishes: three cards fit across, two more slide in
export const cardX = (place: number, pan: number) => CARD.x + (place - pan * 3) * (CARD.w + CARD.gap)

/** The glass on the first screen and in a card: centre and height, in page pixels. */
export const GLASS = { x: 720, y: 418, h: 540 }
export const SLOT = { y: 240, h: 390 }

/** Where the pouring front is at t (0 = off the right edge, 1 = off the left edge), as page x. */
export const frontAt = (t: number) => W + 190 - (W + 380) * t
