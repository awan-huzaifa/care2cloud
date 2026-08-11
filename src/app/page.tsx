import Image from "next/image";
import { supabaseAdmin } from "@/lib/supabase";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

async function getDashboardData() {
  const [{ data: patients }, { count: callCount }] = await Promise.all([
    supabaseAdmin
      .from("patients")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("call_logs")
      .select("*", { count: "exact", head: true }),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const registeredToday =
    patients?.filter((p) => p.created_at.slice(0, 10) === today).length ?? 0;

  return {
    patients: patients ?? [],
    totalCalls: callCount ?? 0,
    registeredToday,
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export default async function DashboardPage() {
  const { patients, totalCalls, registeredToday } = await getDashboardData();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <Image
            src="/logo.png"
            alt="CareCloud"
            width={738}
            height={387}
            className={styles.logo}
            priority
          />
        </div>
        <div className={styles.headerText}>
          <h1>Patient Registration</h1>
          <p className={styles.subtitle}>
            Voice AI intake, backed by live records
          </p>
        </div>
      </header>

      <section className={styles.stats}>
        <div className={styles.statTile}>
          <span className={styles.statLabel}>Total patients</span>
          <span className={styles.statValue}>{patients.length}</span>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statLabel}>Registered today</span>
          <span className={styles.statValue}>{registeredToday}</span>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statLabel}>Calls logged</span>
          <span className={styles.statValue}>{totalCalls}</span>
        </div>
      </section>

      <section className={styles.tableWrap}>
        {patients.length === 0 ? (
          <p className={styles.empty}>No patients registered yet.</p>
        ) : (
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
                <tr key={p.patient_id}>
                  <td>
                    <div className={styles.patientCell}>
                      <span className={styles.avatar}>
                        {initials(p.first_name, p.last_name)}
                      </span>
                      {p.first_name} {p.last_name}
                    </div>
                  </td>
                  <td className={styles.numeric}>
                    ({p.phone_number.slice(0, 3)}) {p.phone_number.slice(3, 6)}-{p.phone_number.slice(6)}
                  </td>
                  <td className={styles.numeric}>{formatDate(p.date_of_birth)}</td>
                  <td>{p.city}, {p.state}</td>
                  <td className={styles.numeric}>{formatDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
