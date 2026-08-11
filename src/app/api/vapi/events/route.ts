import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { normalizePhone } from "@/lib/patient";

// Webhook for Vapi's call-lifecycle events (as opposed to /api/vapi/tools,
// which handles individual tool calls mid-conversation). Set this as the
// assistant's general "Server URL" in the Vapi dashboard:
//   https://<your-domain>/api/vapi/events
// with the same x-vapi-secret header used on the tools webhook.
//
// We only act on the "end-of-call-report" message — every other message
// type Vapi might send here (status-update, transcript, hang, etc.) is
// acknowledged with 200 and ignored.

interface VapiMessage {
  type?: string;
  endedReason?: string;
  summary?: string;
  analysis?: { summary?: string };
  call?: { id?: string; customer?: { number?: string } };
  artifact?: {
    transcript?: string;
    messages?: { role?: string; message?: string }[];
  };
}

function buildTranscript(artifact: VapiMessage["artifact"]): string | null {
  if (artifact?.transcript) return artifact.transcript;
  if (!artifact?.messages?.length) return null;
  return artifact.messages
    .filter((m) => m.role && m.message)
    .map((m) => `${m.role}: ${m.message}`)
    .join("\n");
}

export async function POST(req: NextRequest) {
  if (process.env.VAPI_TOOLS_SECRET) {
    const provided = req.headers.get("x-vapi-secret");
    if (provided !== process.env.VAPI_TOOLS_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let payload: { message?: VapiMessage };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const message = payload.message;
  if (!message || message.type !== "end-of-call-report") {
    return NextResponse.json({ ok: true });
  }

  const callId = message.call?.id ?? null;
  const phone = normalizePhone(message.call?.customer?.number);
  const transcript = buildTranscript(message.artifact);
  const summary = message.summary ?? message.analysis?.summary ?? null;

  let patientId: string | null = null;
  if (phone) {
    const { data: patient } = await supabaseAdmin
      .from("patients")
      .select("patient_id")
      .eq("phone_number", phone)
      .is("deleted_at", null)
      .maybeSingle();
    patientId = patient?.patient_id ?? null;
  }

  const { error } = await supabaseAdmin.from("call_logs").upsert(
    {
      vapi_call_id: callId,
      patient_id: patientId,
      phone_number: phone,
      ended_reason: message.endedReason ?? null,
      transcript,
      summary,
    },
    { onConflict: "vapi_call_id" }
  );

  if (error) {
    console.error("[vapi:events] failed to store call log", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  console.log(
    "[vapi:events] logged call",
    callId,
    "patient:",
    patientId ?? "unmatched"
  );

  return NextResponse.json({ ok: true });
}
