import { SITE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from "./site";

/**
 * Who issues the invoices and on what terms. Fill the empty fields with the company's real details:
 * a field left empty is simply not printed on the invoice.
 */
export const INVOICE_ISSUER = {
  name: "Voom",
  /** The registered company name, e.g. "Voom SARL". */
  legalName: "",
  /** Identifiant commun de l'entreprise (ICE). */
  ice: "",
  /** Registre de commerce (RC) number and city. */
  rc: "",
  /** Identifiant fiscal (IF). */
  taxId: "",
  address: "",
  email: SUPPORT_EMAIL,
  phone: SUPPORT_PHONE,
  website: SITE_URL.replace(/^https?:\/\//, ""),
};

/** The days an agency has to pay after the invoice is issued. */
export const INVOICE_DUE_DAYS = 15;

/** VAT on the commission, in percent. Leave null while Voom does not charge it: the invoice then shows no VAT line. */
export const INVOICE_VAT_RATE: number | null = null;

export type BankId = "cih" | "awb";
export type BankAccount = { id: BankId; bank: string; holder: string; /** The 24 digits of the RIB. */ rib: string };

/**
 * Where agencies pay their invoices: shown on the invoice page and printed on the PDF.
 * Fill in the real accounts: one with no RIB is not shown. The app keeps the same list in `constants/bank.ts`.
 */
export const INVOICE_BANKS: BankAccount[] = [
  { id: "cih", bank: "CIH Bank", holder: "El Mehdi Azhoune", rib: "007610000088530040050572" },
  { id: "awb", bank: "Attijariwafa bank", holder: "El Mehdi Azhoune", rib: "007610000088530040050572" },
];

/** Each bank's logo and the two colours of the strip on its card. */
export const BANK_BRANDS: Record<BankId, { logo: string; colors: [string, string] }> = {
  cih: { logo: "/banks/cih.png", colors: ["#E8500A", "#00A0E3"] },
  awb: { logo: "/banks/awb.png", colors: ["#F7B02B", "#EF6048"] },
};

/** The accounts that are filled in. */
export const activeBanks = () => INVOICE_BANKS.filter((b) => b.rib.trim());

/** 24 digits read easier in groups: bank, city, account, key. */
export function formatRib(rib: string): string {
  const digits = rib.replace(/\s/g, "");
  return digits.length === 24 ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 22)} ${digits.slice(22)}` : rib;
}
