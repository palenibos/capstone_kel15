// Alat bantu database online (mis. Neon untuk deploy Vercel). Hanya berjalan bila DATABASE_URL diisi,
// agar database lokal tidak tersentuh tanpa sengaja.
//   node scripts/databaseOnline.js cek        pastikan DATABASE_URL ada dan isinya bukan versi lama aplikasi
//   node scripts/databaseOnline.js kosongkan  hapus semua tabel dan tipe enum di schema public
const fs = require("fs");
const path = require("path");
const { Sequelize } = require("sequelize");

const KOSONGKAN = `
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
  END LOOP;
  FOR r IN SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
           WHERE n.nspname = 'public' AND t.typtype = 'e' LOOP
    EXECUTE 'DROP TYPE IF EXISTS public.' || quote_ident(r.typname) || ' CASCADE';
  END LOOP;
END $$;`;

function hostTujuan(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "(alamat tidak terbaca)";
  }
}

// Migrasi yang tercatat di database tetapi tidak ada di folder migrations/: databasenya berisi versi lain
// aplikasi ini (mis. versi lengkap sebelum ruang lingkup difokuskan), jadi tidak bisa langsung dilanjutkan.
async function migrasiAsing(sequelize) {
  const [[{ ada }]] = await sequelize.query(`SELECT to_regclass('public."SequelizeMeta"') IS NOT NULL AS ada`);
  if (!ada) return [];
  const milikKami = fs.readdirSync(path.join(__dirname, "..", "migrations"));
  const [rows] = await sequelize.query(`SELECT name FROM "SequelizeMeta" ORDER BY name`);
  return rows.map((r) => r.name).filter((n) => !milikKami.includes(n));
}

async function main(perintah) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL belum diisi. Isi dulu dengan alamat database online, lihat DEPLOY-VERCEL.md.");
    process.exit(1);
  }
  const config = require("../config/config.js")[process.env.NODE_ENV || "development"];
  if (!config.use_env_variable) {
    console.error(`NODE_ENV=${process.env.NODE_ENV} tidak memakai DATABASE_URL. Jalankan tanpa NODE_ENV=test.`);
    process.exit(1);
  }
  console.log(`Database tujuan: ${hostTujuan(url)}`);
  if (!["cek", "kosongkan"].includes(perintah)) {
    console.error(`Perintah tidak dikenal: ${perintah}`);
    process.exit(1);
  }
  const sequelize = new Sequelize(url, config);
  try {
    if (perintah === "cek") {
      if ((await migrasiAsing(sequelize)).length === 0) return;
      console.error("Database ini masih berisi versi lama aplikasi, strukturnya berbeda.");
      console.error("Kosongkan dan isi ulang dengan: npm run db:online:ulang (semua data di database itu diganti data awal).");
      process.exitCode = 1;
      return;
    }
    await sequelize.query(KOSONGKAN);
    console.log("Semua tabel di database online dihapus.");
  } finally {
    await sequelize.close();
  }
}

main(process.argv[2]).catch((error) => {
  console.error(`Gagal: ${error.message}`);
  process.exit(1);
});
