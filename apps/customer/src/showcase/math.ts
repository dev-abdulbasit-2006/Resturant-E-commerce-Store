export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => t * t * (3 - 2 * t)
/** 0 to 1 while v goes from a to b, easing in and out. */
export const ramp = (a: number, b: number, v: number) => smooth(clamp((v - a) / (b - a)))
export const outCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
export const outBack = (t: number) => {
  const x = clamp(t) - 1
  return 1 + 2.4 * x * x * x + 1.4 * x * x
}
export const mod = (n: number, m: number) => ((n % m) + m) % m
