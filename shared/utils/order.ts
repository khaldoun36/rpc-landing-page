// Checkout form rules, shared by the checkout page and worker.ts so the browser and the server always agree.

export const EMIRATES = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;

export interface OrderDetails {
  name: string;
  /** Normalised by validateOrder: +9715XXXXXXXX. */
  phone: string;
  emirate: string;
  area: string;
  building: string;
  unit: string;
  notes: string;
}

export type OrderErrors = Partial<Record<keyof OrderDetails, string>>;

/** "+971 50 123 4567", "050 123 4567", "00971 (0)50 1234567" or "501234567" to "+971501234567";
 *  null if it isn't a UAE mobile number. */
export function normalizeUaeMobile(input: string) {
  const match = /^(?:(?:\+|00)?971)?0?(5\d{8})$/.exec(
    input.replace(/[\s().-]/g, ""),
  );
  return match ? `+971${match[1]}` : null;
}

const REQUIRED = {
  name: "Enter your full name.",
  emirate: "Choose your emirate.",
  area: "Enter your area.",
  building: "Enter your building or villa name or number.",
  unit: "Enter your apartment or villa number.",
} as const;

const MAX_LENGTH = 100;
const MAX_NOTES_LENGTH = 500;

/** Cleans up and checks a submitted form. `values` is safe to use only when `errors` is empty. */
export function validateOrder(input: Record<string, unknown>) {
  // Control characters (including line breaks) out, runs of spaces down to one. Notes keep their line breaks.
  const text = (key: keyof OrderDetails) => {
    const value = typeof input[key] === "string" ? input[key] : "";
    return key === "notes"
      ? value.replace(/[^\P{Cc}\n]/gu, "").trim()
      : value
          .replace(/\p{Cc}/gu, " ")
          .replace(/\s+/g, " ")
          .trim();
  };
  const values: OrderDetails = {
    name: text("name"),
    phone: text("phone"),
    emirate: text("emirate"),
    area: text("area"),
    building: text("building"),
    unit: text("unit"),
    notes: text("notes"),
  };
  const errors: OrderErrors = {};

  for (const key of Object.keys(REQUIRED) as (keyof typeof REQUIRED)[]) {
    if (!values[key]) errors[key] = REQUIRED[key];
    else if (values[key].length > MAX_LENGTH)
      errors[key] = `Keep this under ${MAX_LENGTH} characters.`;
  }
  if (values.emirate && !EMIRATES.some((e) => e === values.emirate))
    errors.emirate = REQUIRED.emirate;

  const phone = normalizeUaeMobile(values.phone);
  if (phone) values.phone = phone;
  else errors.phone = "Enter a UAE mobile number, for example 050 123 4567.";

  if (values.notes.length > MAX_NOTES_LENGTH)
    errors.notes = `Keep this under ${MAX_NOTES_LENGTH} characters.`;

  return { values, errors };
}
