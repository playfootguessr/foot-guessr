/** Colour for a 0-1000 score: green / gold / coral (same bands as the result squares). */
export const scoreColorOf = (s: number) => (s >= 700 ? '#22c55e' : s >= 300 ? '#fbbf24' : '#db5049')
