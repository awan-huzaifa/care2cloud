# Manual test call script

## Test 1 — Happy path registration

Say roughly this, adjusting naturally as the agent responds:

1. Phone number: **"555-123-9999"** (use a number NOT in the seed data —
   5551234567 and 5559876543 are already Jane Doe / John Smith)
2. First/last name: **"Alex Rivera"**
3. Date of birth: **"March 3rd, 1990"**
4. Sex: **"Male"**
5. Address: **"123 Test Street, Denver, Colorado, 80202"**
6. When asked about optional fields: **"No thanks"**
7. Confirm when it reads everything back: **"Yes that's correct"**

**Check afterward:**
```
curl -s "http://localhost:3000/api/patients?phone_number=5551239999"
```
Confirm Alex Rivera is there with all fields correct.

## Test 2 — Invalid field re-prompt (per-field, not full restart)

Start a new call, different phone number (e.g. "555-222-8888"). When asked
for date of birth, say **"February 30th, 2030"** (invalid date, also in the
future). The agent should catch this itself and re-ask — it should NOT
restart the whole conversation. Then give a valid DOB and continue.

Repeat this same idea later in the call with the zip code — say
**"1234"** (4 digits) when asked, confirm it re-asks just for zip.

## Test 3 — Correction mid-flow

During name collection, say a name, then immediately correct it:
**"My last name is Davies... actually wait, it's D-A-V-I-S, not
D-A-V-I-E-S."** The agent should use "Davis," not "Davies," in the final
confirmation — and shouldn't need you to repeat the rest of your info.

## Test 4 — Duplicate detection / update path

Call again using the **same phone number from Test 1** (555-123-9999). The
agent should recognize it via `lookup_patient_by_phone` and ask if you want
to update instead of creating a new record. Say **"yes, update my
address"** and give a new address. Then verify:
```
curl -s "http://localhost:3000/api/patients?phone_number=5551239999"
```
Confirm there's still only ONE record for Alex Rivera, with the new address
— not a second duplicate row.

## Test 5 — Optional fields opt-in

Register a new patient (new phone number) and this time, when offered
optional fields, say **"yes, I'd like to add insurance info"** — give a
provider name and member ID, but decline emergency contact. Confirm the
readback only mentions what you actually provided.

## Test 6 — Hang up mid-call

Call, get partway through (e.g. after giving your name and DOB), then just
hang up before finishing. Call back on the same number and confirm:
- No partial/garbage record was created from the dropped call
  (`curl "http://localhost:3000/api/patients?phone_number=<that number>"`
  should return nothing, or `lookup_patient_by_phone` should report "not
  found" if you ask the agent).
- The new call starts a clean registration.

## Test 7 — Spanish switch (bonus)

Early in a call, say **"Hablo español"** and see if the agent switches
language for the rest of the call.

---

After each test, tail the server logs (`npm run dev` terminal) to see the
`[vapi:create_patient]` / `[vapi:update_patient]` log lines confirming what
was actually written — useful for catching cases where the agent *says*
"you're all set" but the tool call actually failed or was never made.
