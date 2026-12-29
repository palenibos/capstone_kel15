const { spawnSync } = require("child_process");
const path = require("path");
const { Sequelize } = require("sequelize");
const { sequelize } = require("../models");

// Database tiruan di PostgreSQL lokal, menggantikan database online.
const { username, password, host, port } = sequelize.config;
const nama = `${sequelize.getDatabaseName()}_online`;
const url = `postgresql://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host === "localhost" ? "localhost" : "127.0.0.1"}:${port}/${nama}`;
let online;

const jalankan = (perintah, env = { DATABASE_URL: url }) => {
  const bersih = { ...process.env, NODE_ENV: "development", DATABASE_URL: "" };
  const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(__dirname, "..", "scripts", "databaseOnline.js"), perintah], { env: { ...bersih, ...env } });
  return { status, keluaran: `${stdout}${stderr}` };
};

beforeAll(async () => {
  await sequelize.query(`DROP DATABASE IF EXISTS "${nama}"`);
  await sequelize.query(`CREATE DATABASE "${nama}"`);
  online = new Sequelize(url, { logging: false });
});

afterAll(async () => {
  await online.close();
  await sequelize.query(`DROP DATABASE IF EXISTS "${nama}"`);
  await sequelize.close();
});

test("tanpa DATABASE_URL berhenti dengan petunjuk", () => {
  const { status, keluaran } = jalankan("cek", {});
  expect(status).toBe(1);
  expect(keluaran).toContain("DATABASE_URL belum diisi");
});

test("database kosong lolos pemeriksaan", () => {
  expect(jalankan("cek").status).toBe(0);
});

test("database yang berisi versi lama ditolak dengan petunjuk memakai db:online:ulang", async () => {
  await online.query(`CREATE TABLE "Users" (id int); CREATE TABLE "SequelizeMeta" (name varchar PRIMARY KEY); INSERT INTO "SequelizeMeta" VALUES ('20260721072800-create-user.js')`);
  const { status, keluaran } = jalankan("cek");
  expect(status).toBe(1);
  expect(keluaran).toContain("npm run db:online:ulang");
});

test("kosongkan menghapus semua tabel dan tipe, lalu pemeriksaan lolos", async () => {
  await online.query(`CREATE TYPE enum_uji AS ENUM ('a')`);
  expect(jalankan("kosongkan").status).toBe(0);
  const [tabel] = await online.query(`SELECT tablename FROM pg_tables WHERE schemaname='public'`);
  const [tipe] = await online.query(`SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND typtype='e'`);
  expect([tabel, tipe]).toEqual([[], []]);
  expect(jalankan("cek").status).toBe(0);
});

test("database yang sudah berisi versi ini lolos pemeriksaan (aman dijalankan ulang)", async () => {
  await online.query(`CREATE TABLE "SequelizeMeta" (name varchar PRIMARY KEY); INSERT INTO "SequelizeMeta" VALUES ('20261229000001-akun.js')`);
  expect(jalankan("cek").status).toBe(0);
});
