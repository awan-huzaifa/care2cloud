import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validatePatientInput } from "@/lib/patient";
import { ok, fail } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  let query = supabaseAdmin.from("patients").select("*").is("deleted_at", null);

  const lastName = params.get("last_name");
  if (lastName) query = query.ilike("last_name", lastName);

  const dob = params.get("date_of_birth");
  if (dob) query = query.eq("date_of_birth", dob);

  const phone = params.get("phone_number");
  if (phone) query = query.eq("phone_number", phone.replace(/\D/g, ""));

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) return fail(error.message, 500);

  return ok(data);
}

// POST /patients
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Request body must be valid JSON.", 400);
  }

  const { data: validated, errors } = validatePatientInput(body, { partial: false });
  if (errors) return fail(JSON.stringify(errors), 422);

  const { data, error } = await supabaseAdmin
    .from("patients")
    .insert(validated)
    .select()
    .single();

  if (error) return fail(error.message, 500);

  return ok(data, 201);
}
