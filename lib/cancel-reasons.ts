/** The reasons a renter picks when cancelling. Stored as this English text, like in the app; only the label on screen is translated. */
export const CANCEL_REASONS = ["Plans changed", "Found a better option", "Emergency", "Booked by mistake", "Other"];

/** A stored reason in the reader's language; text that is not one of the choices (an older or free-text reason) is shown as written. */
export function cancelReasonLabel(stored: string | null | undefined, labels: readonly string[]): string | null {
  if (!stored) return null;
  const i = CANCEL_REASONS.indexOf(stored);
  return i >= 0 ? labels[i] : stored;
}
