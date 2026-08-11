export const SEX_VALUES = ["Male", "Female", "Other", "Decline to Answer"] as const;
export type Sex = (typeof SEX_VALUES)[number];

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL",
  "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT",
  "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
  "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
]);

export interface PatientInput {
  first_name: string;
  last_name: string;
  date_of_birth: string; 
  sex: Sex;
  phone_number: string; 
  email?: string | null;
  address_line_1: string;
  address_line_2?: string | null;
  city: string;
  state: string; 
  zip_code: string;
  insurance_provider?: string | null;
  insurance_member_id?: string | null;
  preferred_language?: string;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
}

export interface PatientRecord extends PatientInput {
  patient_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CallLogRecord {
  id: string;
  patient_id: string | null;
  vapi_call_id: string | null;
  phone_number: string | null;
  ended_reason: string | null;
  transcript: string | null;
  summary: string | null;
  created_at: string;
}

const NAME_RE = /^[A-Za-z'-]{1,50}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const ZIP_RE = /^\d{5}(-\d{4})?$/;

export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/\D/g, "");
  const stripped = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^\d{10}$/.test(stripped) ? stripped : null;
}

function normalizeDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();

  let year: number, month: number, day: number;
  const mdy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (mdy) {
    month = Number(mdy[1]);
    day = Number(mdy[2]);
    year = Number(mdy[3]);
  } else if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  const isValidCalendarDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!isValidCalendarDate) return null;
  if (date.getTime() > Date.now()) return null;

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

type ValidationErrors = Record<string, string>;

type ValidationResult =
  | { data: Partial<PatientInput>; errors: null }
  | { data: null; errors: ValidationErrors };

export function validatePatientInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { data: null, errors: { _: "Request body must be a JSON object." } };
  }
  const input = body as Record<string, unknown>;
  const errors: ValidationErrors = {};
  const data: Partial<PatientInput> = {};

  const has = (field: string) => Object.prototype.hasOwnProperty.call(input, field);
  const required = (field: string) => !partial || has(field);

  if (required("first_name")) {
    const v = input.first_name;
    if (typeof v !== "string" || !NAME_RE.test(v.trim())) {
      errors.first_name = "first_name must be 1-50 alphabetic characters (hyphens/apostrophes allowed).";
    } else {
      data.first_name = v.trim();
    }
  }

  if (required("last_name")) {
    const v = input.last_name;
    if (typeof v !== "string" || !NAME_RE.test(v.trim())) {
      errors.last_name = "last_name must be 1-50 alphabetic characters (hyphens/apostrophes allowed).";
    } else {
      data.last_name = v.trim();
    }
  }

  if (required("date_of_birth")) {
    const normalized = normalizeDate(input.date_of_birth);
    if (!normalized) {
      errors.date_of_birth = "date_of_birth must be a valid date (MM/DD/YYYY) and not in the future.";
    } else {
      data.date_of_birth = normalized;
    }
  }

  if (required("sex")) {
    const v = input.sex;
    if (typeof v !== "string" || !SEX_VALUES.includes(v as Sex)) {
      errors.sex = `sex must be one of: ${SEX_VALUES.join(", ")}.`;
    } else {
      data.sex = v as Sex;
    }
  }

  if (required("phone_number")) {
    const normalized = normalizePhone(input.phone_number);
    if (!normalized) {
      errors.phone_number = "phone_number must be a valid 10-digit U.S. phone number.";
    } else {
      data.phone_number = normalized;
    }
  }

  if (has("email") && input.email !== null && input.email !== undefined && input.email !== "") {
    const v = input.email;
    if (typeof v !== "string" || !EMAIL_RE.test(v.trim())) {
      errors.email = "email must be a valid email address.";
    } else {
      data.email = v.trim().toLowerCase();
    }
  } else if (has("email")) {
    data.email = null;
  }

  if (required("address_line_1")) {
    const v = input.address_line_1;
    if (typeof v !== "string" || v.trim().length < 1) {
      errors.address_line_1 = "address_line_1 is required.";
    } else {
      data.address_line_1 = v.trim();
    }
  }

  if (has("address_line_2")) {
    const v = input.address_line_2;
    data.address_line_2 = typeof v === "string" && v.trim() ? v.trim() : null;
  }

  if (required("city")) {
    const v = input.city;
    if (typeof v !== "string" || v.trim().length < 1 || v.trim().length > 100) {
      errors.city = "city must be 1-100 characters.";
    } else {
      data.city = v.trim();
    }
  }

  if (required("state")) {
    const v = input.state;
    const upper = typeof v === "string" ? v.trim().toUpperCase() : "";
    if (!US_STATE_CODES.has(upper)) {
      errors.state = "state must be a valid 2-letter U.S. state abbreviation.";
    } else {
      data.state = upper;
    }
  }

  if (required("zip_code")) {
    const v = input.zip_code;
    if (typeof v !== "string" || !ZIP_RE.test(v.trim())) {
      errors.zip_code = "zip_code must be 5 digits or ZIP+4 format (e.g. 12345 or 12345-6789).";
    } else {
      data.zip_code = v.trim();
    }
  }

  if (has("insurance_provider")) {
    const v = input.insurance_provider;
    data.insurance_provider = typeof v === "string" && v.trim() ? v.trim() : null;
  }

  if (has("insurance_member_id")) {
    const v = input.insurance_member_id;
    if (typeof v === "string" && v.trim() && !/^[A-Za-z0-9-]{1,50}$/.test(v.trim())) {
      errors.insurance_member_id = "insurance_member_id must be alphanumeric.";
    } else {
      data.insurance_member_id = typeof v === "string" && v.trim() ? v.trim() : null;
    }
  }

  if (has("preferred_language")) {
    const v = input.preferred_language;
    data.preferred_language = typeof v === "string" && v.trim() ? v.trim() : "English";
  }

  if (has("emergency_contact_name")) {
    const v = input.emergency_contact_name;
    data.emergency_contact_name = typeof v === "string" && v.trim() ? v.trim() : null;
  }

  if (has("emergency_contact_phone")) {
    const v = input.emergency_contact_phone;
    if (v === null || v === undefined || v === "") {
      data.emergency_contact_phone = null;
    } else {
      const normalized = normalizePhone(v);
      if (!normalized) {
        errors.emergency_contact_phone = "emergency_contact_phone must be a valid 10-digit U.S. phone number.";
      } else {
        data.emergency_contact_phone = normalized;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { data: null, errors };
  }
  return { data, errors: null };
}
