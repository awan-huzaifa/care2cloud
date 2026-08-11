  -- Patients table for Voice AI Agent Patient Registration


  create extension if not exists "pgcrypto";

  create table if not exists patients (
    patient_id                uuid primary key default gen_random_uuid(),

    first_name                text not null check (first_name ~ '^[A-Za-z''\-]{1,50}$'),
    last_name                 text not null check (last_name ~ '^[A-Za-z''\-]{1,50}$'),
    date_of_birth             date not null check (date_of_birth <= current_date),
    sex                       text not null check (sex in ('Male', 'Female', 'Other', 'Decline to Answer')),
    phone_number              text not null check (phone_number ~ '^[0-9]{10}$'),
    email                     text check (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),

    address_line_1            text not null,
    address_line_2            text,
    city                      text not null check (char_length(city) between 1 and 100),
    state                     text not null check (state = upper(state) and state in (
      'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
      'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
      'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
      'VA','WA','WV','WI','WY','DC'
    )),
    zip_code                  text not null check (zip_code ~ '^[0-9]{5}(-[0-9]{4})?$'),

    insurance_provider        text,
    insurance_member_id       text,
    preferred_language        text not null default 'English',

    emergency_contact_name    text,
    emergency_contact_phone   text check (emergency_contact_phone is null or emergency_contact_phone ~ '^[0-9]{10}$'),

    created_at                timestamptz not null default now(),
    updated_at                timestamptz not null default now(),
    deleted_at                timestamptz
  );

 
  alter table patients enable row level security;

 
  create index if not exists idx_patients_phone_number on patients (phone_number) where deleted_at is null;
  create index if not exists idx_patients_last_name on patients (last_name) where deleted_at is null;
  create index if not exists idx_patients_date_of_birth on patients (date_of_birth) where deleted_at is null;

  create or replace function set_updated_at()
  returns trigger as $$
  begin
    new.updated_at = now();
    return new;
  end;
  $$ language plpgsql;

  drop trigger if exists trg_patients_updated_at on patients;
  create trigger trg_patients_updated_at
    before update on patients
    for each row
    execute function set_updated_at();

  insert into patients (
    first_name, last_name, date_of_birth, sex, phone_number, email,
    address_line_1, city, state, zip_code, preferred_language
  ) values
    ('Jane', 'Doe', '1990-04-12', 'Female', '5551234567', 'jane.doe@example.com',
    '123 Main St', 'Springfield', 'IL', '62704', 'English'),
    ('John', 'Smith', '1985-11-02', 'Male', '5559876543', null,
    '456 Oak Ave', 'Austin', 'TX', '73301', 'English')
  on conflict do nothing;
