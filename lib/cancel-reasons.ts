/** The reasons a renter picks when cancelling. Stored as this English text, like in the app; only the label on screen is translated. */
export const CANCEL_REASONS = ["Plans changed", "Found a better option", "Emergency", "Booked by mistake", "Other"];

/** The reasons an agency picks when it cancels a confirmed booking. Stored as this English text too. */
export const AGENCY_CANCEL_REASONS = ["Car not available", "Car in repair", "Double booking", "Renter asked to cancel", "Other"];

/** A stored reason in the reader's language, whoever gave it (renter or agency); text that is not one of the choices (an older or free-text reason) is shown as written. */
export function cancelReasonLabel(stored: string | null | undefined, renterLabels: readonly string[], agencyLabels: readonly string[]): string | null {
  if (!stored || stored === "agency_cancelled" || stored === "agency_declined" || stored === "auto_expired") return null;
  const i = CANCEL_REASONS.indexOf(stored);
  if (i >= 0) return renterLabels[i];
  const j = AGENCY_CANCEL_REASONS.indexOf(stored);
  return j >= 0 ? agencyLabels[j] : stored;
}
