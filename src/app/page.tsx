import Image from "next/image";
import { supabaseAdmin } from "@/lib/supabase";
import { PatientsTable } from "./PatientsTable";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

async function getDashboardData() {
  const [{ data: patients }, { data: callLogs }] = await Promise.all([
    supabaseAdmin
      .from("patients")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("call_logs")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const registeredToday =
    patients?.filter((p) => p.created_at.slice(0, 10) === today).length ?? 0;

  return {
    patients: patients ?? [],
    callLogs: callLogs ?? [],
    registeredToday,
  };
}

export default async function DashboardPage() {
  const { patients, callLogs, registeredToday } = await getDashboardData();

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
          <span className={styles.statValue}>{callLogs.length}</span>
        </div>
      </section>

      <PatientsTable patients={patients} />
    </main>
  );
}
