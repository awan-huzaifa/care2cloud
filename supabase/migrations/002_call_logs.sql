-- Call transcripts, linked to the patient they belong to when identifiable.
-- Run this in the Supabase SQL editor same as 001_patients.sql.

create table if not exists call_logs (
  id                uuid primary key default gen_random_uuid(),
  patient_id        uuid references patients (patient_id),
  vapi_call_id      text unique,
  phone_number      text,
  ended_reason      text,
  transcript        text,
  summary           text,
  created_at        timestamptz not null default now()
);

alter table call_logs enable row level security;

create index if not exists idx_call_logs_patient_id on call_logs (patient_id);
