"use client";

import { useEffect, useState } from "react";
import type { PatientRecord } from "@/lib/patient";
import styles from "./page.module.css";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatPhone(phone: string) {
  return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`;
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <span className={styles.fieldValue}>{value ?? "—"}</span>
    </div>
  );
}

export function PatientsTable({ patients }: { patients: PatientRecord[] }) {
  const [selected, setSelected] = useState<PatientRecord | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  if (patients.length === 0) {
    return (
      <section className={styles.tableWrap}>
        <p className={styles.empty}>No patients registered yet.</p>
      </section>
    );
  }

  return (
    <>
      <section className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Patient</th>
              <th>Phone</th>
              <th>Date of birth</th>
              <th>Location</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => (
              <tr
                key={p.patient_id}
                className={styles.clickableRow}
                onClick={() => setSelected(p)}
              >
                <td>
                  <div className={styles.patientCell}>
                    <span className={styles.avatar}>
                      {initials(p.first_name, p.last_name)}
                    </span>
                    {p.first_name} {p.last_name}
                  </div>
                </td>
                <td className={styles.numeric}>{formatPhone(p.phone_number)}</td>
                <td className={styles.numeric}>{formatDate(p.date_of_birth)}</td>
                <td>{p.city}, {p.state}</td>
                <td className={styles.numeric}>{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {selected && (
        <div className={styles.overlay} onClick={() => setSelected(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              ×
            </button>

            <div className={styles.modalHeader}>
              <span className={styles.avatarLarge}>
                {initials(selected.first_name, selected.last_name)}
              </span>
              <div>
                <h2 className={styles.modalName}>
                  {selected.first_name} {selected.last_name}
                </h2>
                <span className={styles.modalId}>{selected.patient_id}</span>
              </div>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.fieldGroup}>
                <h3 className={styles.groupTitle}>Contact</h3>
                <div className={styles.fieldGrid}>
                  <Field label="Phone" value={formatPhone(selected.phone_number)} />
                  <Field label="Email" value={selected.email} />
                  <Field label="Sex" value={selected.sex} />
                  <Field label="Date of birth" value={formatDate(selected.date_of_birth)} />
                  <Field label="Preferred language" value={selected.preferred_language} />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <h3 className={styles.groupTitle}>Address</h3>
                <div className={styles.fieldGrid}>
                  <Field label="Street" value={selected.address_line_1} />
                  <Field label="Unit" value={selected.address_line_2} />
                  <Field label="City" value={selected.city} />
                  <Field label="State" value={selected.state} />
                  <Field label="ZIP" value={selected.zip_code} />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <h3 className={styles.groupTitle}>Insurance</h3>
                <div className={styles.fieldGrid}>
                  <Field label="Provider" value={selected.insurance_provider} />
                  <Field label="Member ID" value={selected.insurance_member_id} />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <h3 className={styles.groupTitle}>Emergency contact</h3>
                <div className={styles.fieldGrid}>
                  <Field label="Name" value={selected.emergency_contact_name} />
                  <Field
                    label="Phone"
                    value={
                      selected.emergency_contact_phone
                        ? formatPhone(selected.emergency_contact_phone)
                        : null
                    }
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <h3 className={styles.groupTitle}>Record</h3>
                <div className={styles.fieldGrid}>
                  <Field label="Registered" value={formatDateTime(selected.created_at)} />
                  <Field label="Last updated" value={formatDateTime(selected.updated_at)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
