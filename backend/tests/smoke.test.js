const request = require("supertest");
const app = require("../app");
const { sequelize } = require("../models");
afterAll(() => sequelize.close());

test("tes memakai database test, bukan database development", () => {
  expect(sequelize.getDatabaseName()).toMatch(/_test$/);
});

test("GET / membalas 200", async () => {
  const res = await request(app).get("/");
  expect(res.status).toBe(200);
});

describe("semua galat dibalas JSON berbahasa Indonesia", () => {
  const { tokenUntuk, auth } = require("./helpers");

  test("body JSON rusak → 400, bukan halaman HTML", async () => {
    const res = await request(app).post("/login").set("Content-Type", "application/json").send('{"email":');
    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toMatch(/json/);
    expect(res.body).toEqual({ message: "Format JSON tidak valid" });
  });

  test("alamat yang tidak ada → 404 JSON", async () => {
    const token = await tokenUntuk("admin@kosanmantan.id");
    const res = await request(app).get("/tidak-ada").set(auth(token));
    expect([res.status, res.body]).toEqual([404, { message: "Alamat tidak ditemukan" }]);
  });

  test("nilai yang ditolak database (angka/jam/tanggal tidak valid) → 400, bukan 500", async () => {
    const admin = await tokenUntuk("admin@kosanmantan.id");
    const staff = await tokenUntuk("budi@kosanmantan.id");
    const terlaluBesar = await request(app).post("/stok/laporan").set(auth(staff)).send({ items: [{ id_bahan: 1, sisa_stok: 1e15 }] });
    expect([terlaluBesar.status, terlaluBesar.body.message]).toEqual([400, "Format data tidak valid"]);
    const bahan = await request(app).post("/bahan-baku/abc/masuk").set(auth(admin)).send({ jumlah: 1 });
    expect(bahan.status).toBeGreaterThanOrEqual(400);
    expect(bahan.status).toBeLessThan(500);
  });
});
