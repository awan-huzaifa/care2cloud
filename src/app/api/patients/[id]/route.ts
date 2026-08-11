import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validatePatientInput } from "@/lib/patient";
import { ok, fail } from "@/lib/api-response";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteContext = { params: Promise<{ id: string }> };

// GET /patients/:id
export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return fail("Invalid patient_id format.", 400);

  const { data, error } = await supabaseAdmin
    .from("patients")
    .select("*")
    .eq("patient_id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail("Patient not found.", 404);

  return ok(data);
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return fail("Invalid patient_id format.", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Request body must be valid JSON.", 400);
  }

  const { data: validated, errors } = validatePatientInput(body, { partial: true });
  if (errors) return fail(JSON.stringify(errors), 422);
  if (!validated || Object.keys(validated).length === 0) {
    return fail("No valid fields provided to update.", 400);
  }

  const { data, error } = await supabaseAdmin
    .from("patients")
    .update(validated)
    .eq("patient_id", id)
    .is("deleted_at", null)
    .select()
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail("Patient not found.", 404);

  return ok(data);
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return fail("Invalid patient_id format.", 400);

  const { data, error } = await supabaseAdmin
    .from("patients")
    .update({ deleted_at: new Date().toISOString() })
    .eq("patient_id", id)
    .is("deleted_at", null)
    .select()
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail("Patient not found.", 404);

  return ok(data);
}
