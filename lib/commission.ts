/**
 * Voom's commission is taken from the agency, never added to what the renter pays:
 * `total_price` is the rental price, `service_fee` is the commission on it, and the agency receives the difference.
 */
export type Priced = { total_price: number; service_fee?: number | null };

export const commissionOf = (b: Priced) => b.service_fee ?? 0;
export const netOf = (b: Priced) => b.total_price - commissionOf(b);
/** The commission as a whole percentage of the rental price (5 for 5 %). */
export const commissionPercent = (b: Priced) => (b.total_price > 0 ? Math.round((commissionOf(b) / b.total_price) * 100) : 0);
