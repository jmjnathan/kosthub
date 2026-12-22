/**
 * PostgreSQL lokal untuk development, tanpa Docker / instalasi sistem.
 * Jalankan: `npm run db:local` (biarkan terminal tetap terbuka), lalu `npm run dev` di terminal lain.
 * Data tersimpan di ./.local-db (di-ignore git). Hapus folder itu untuk reset total.
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const DATA_DIR = resolve(".local-db");
const PORT = 54329; // bukan 5432 agar tidak bentrok dengan PostgreSQL lain
const DB_NAME = "kos";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: true,
});

const firstRun = !existsSync(DATA_DIR);
if (firstRun) await pg.initialise();
await pg.start();

try {
  await pg.createDatabase(DB_NAME);
} catch {
  // database sudah ada
}

console.log(`PostgreSQL lokal siap di postgresql://postgres:postgres@localhost:${PORT}/${DB_NAME}`);
console.log("Tekan Ctrl+C untuk berhenti.");

const shutdown = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
