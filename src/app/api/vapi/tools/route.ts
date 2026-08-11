import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validatePatientInput } from "@/lib/patient";



if (!process.env.VAPI_TOOLS_SECRET) {
  console.warn(
    "VAPI_TOOLS_SECRET is not set — this webhook is unauthenticated. Set it and " +
      "configure the same value as a header/secret on the Vapi tool before going live."
  );
}

type ToolArgs = Record<string, unknown>;
type ToolHandler = (args: ToolArgs) => Promise<string>;

function normalizePhoneArg(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/\D/g, "");
  const stripped = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^\d{10}$/.test(stripped) ? stripped : null;
}


const lookupPatientByPhone: ToolHandler = async (args) => {
  const phone = normalizePhoneArg(args.phone_number);
  if (!phone) {
    return JSON.stringify({ found: false, error: "phone_number was not a valid 10-digit number." });
  }

  const { data, error } = await supabaseAdmin
    .from("patients")
    .select("*")
    .eq("phone_number", phone)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return JSON.stringify({ found: false, error: error.message });
  if (!data) return JSON.stringify({ found: false });

  return JSON.stringify({ found: true, patient: data });
};

// Creates a new patient record after the caller has confirmed their info.
const createPatient: ToolHandler = async (args) => {
  const { data: validated, errors } = validatePatientInput(args, { partial: false });
  if (errors) {
    // Field-level errors let the assistant re-prompt for the exact field
    // that failed instead of restarting the whole conversation.
    return JSON.stringify({ success: false, errors });
  }

  const { data, error } = await supabaseAdmin
    .from("patients")
    .insert(validated)
    .select()
    .single();

  if (error) return JSON.stringify({ success: false, error: error.message });

  console.log("[vapi:create_patient] saved patient", JSON.stringify(data));
  return JSON.stringify({ success: true, patient: data });
};

// Updates an existing patient, identified by patient_id or phone_number.
const updatePatient: ToolHandler = async (args) => {
  const patientId = typeof args.patient_id === "string" ? args.patient_id : null;
  const phone = normalizePhoneArg(args.phone_number);
  if (!patientId && !phone) {
    return JSON.stringify({ success: false, error: "patient_id or phone_number is required to identify the record." });
  }

  const rest = Object.fromEntries(
    Object.entries(args).filter(([key]) => key !== "patient_id" && key !== "phone_number")
  );

  const { data: validated, errors } = validatePatientInput(rest, { partial: true });
  if (errors) return JSON.stringify({ success: false, errors });

  let query = supabaseAdmin.from("patients").update(validated ?? {}).is("deleted_at", null);
  query = patientId ? query.eq("patient_id", patientId) : query.eq("phone_number", phone as string);

  const { data, error } = await query.select().maybeSingle();
  if (error) return JSON.stringify({ success: false, error: error.message });
  if (!data) return JSON.stringify({ success: false, error: "Patient not found." });

  console.log("[vapi:update_patient] updated patient", JSON.stringify(data));
  return JSON.stringify({ success: true, patient: data });
};

// Map each Vapi dashboard tool's exact `name` to its handler here.
const TOOL_HANDLERS: Record<string, ToolHandler> = {
  lookup_patient_by_phone: lookupPatientByPhone,
  create_patient: createPatient,
  update_patient: updatePatient,
};

interface VapiToolCall {
  id: string;
  type?: string;
  function?: { name: string; arguments: ToolArgs | string };
  name?: string;
  arguments?: ToolArgs | string;
}

function parseArguments(raw: ToolArgs | string | undefined): ToolArgs {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw;
}

export async function POST(req: NextRequest) {
  if (process.env.VAPI_TOOLS_SECRET) {
    const provided = req.headers.get("x-vapi-secret");
    if (provided !== process.env.VAPI_TOOLS_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let payload: { message?: { toolCallList?: VapiToolCall[] } };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const toolCalls = payload.message?.toolCallList ?? [];
  console.log("[vapi:tools] received", toolCalls.length, "tool call(s)");

  const results = await Promise.all(
    toolCalls.map(async (call) => {
      const name = call.function?.name ?? call.name ?? "";
      const args = parseArguments(call.function?.arguments ?? call.arguments);
      const handler = TOOL_HANDLERS[name];

      if (!handler) {
        console.warn(`[vapi:tools] no handler registered for tool "${name}"`);
        return { toolCallId: call.id, result: JSON.stringify({ success: false, error: `Unknown tool: ${name}` }) };
      }

      try {
        const result = await handler(args);
        return { toolCallId: call.id, result };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error(`[vapi:tools] handler "${name}" threw`, message);
        return { toolCallId: call.id, result: JSON.stringify({ success: false, error: message }) };
      }
    })
  );

  return NextResponse.json({ results });
}
