const jwt = require("jsonwebtoken");
const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");
afterAll(() => sequelize.close());

const login = (body) => request(app).post("/login").send(body);

describe("POST /login", () => {
  test("login dengan email membalas token dan data user beserta role", async () => {
    const res = await login({ email: "admin@kosanmantan.id", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 1, username: "admin", email: "admin@kosanmantan.id", fullName: "Admin Kafe", role: "admin" });
    expect(jwt.verify(res.body.access_token, process.env.JWT_SECRET)).toMatchObject({ id: 1, role: "admin" });
  });

  test("login dengan username juga bisa", async () => {
    const res = await login({ email: "andi.pratama", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("kasir");
  });

  test("tanpa email/username → 400", async () => {
    const res = await login({ password: "password123" });
    expect([res.status, res.body.message]).toEqual([400, "Email atau username wajib diisi"]);
  });

  test("akun nonaktif ditolak → 403 'Akun dinonaktifkan'", async () => {
    await sequelize.query(`UPDATE "Users" SET "isActive"=false WHERE email='eko@kosanmantan.id'`);
    const res = await login({ email: "eko@kosanmantan.id", password: "password123" });
    await sequelize.query(`UPDATE "Users" SET "isActive"=true WHERE email='eko@kosanmantan.id'`);
    expect([res.status, res.body.message]).toEqual([403, "Akun dinonaktifkan"]);
  });
});

describe("masa berlaku token", () => {
  const jwt = require("jsonwebtoken");

  test("token login punya masa berlaku", async () => {
    const { iat, exp } = jwt.decode(await tokenUntuk("citra@kosanmantan.id"));
    expect(exp).toBeGreaterThan(iat);
  });

  test("token yang sudah lewat masa berlakunya → 401 sesi berakhir", async () => {
    const [[citra]] = await sequelize.query(`SELECT id FROM "Users" WHERE email='citra@kosanmantan.id'`);
    const basi = jwt.sign({ id: citra.id, role: "kasir", exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
    const res = await request(app).get("/me").set(auth(basi));
    expect([res.status, res.body.message]).toEqual([401, "Sesi berakhir, silakan login kembali"]);
  });
});

describe("GET /me", () => {
  test("membalas data pengguna yang login tanpa password", async () => {
    const token = await tokenUntuk("citra@kosanmantan.id");
    const res = await request(app).get("/me").set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: "citra@kosanmantan.id", role: "kasir", fullName: "Citra Lestari" });
    expect(res.body).not.toHaveProperty("password");
  });

  test("token milik akun yang lalu dinonaktifkan → 401", async () => {
    const token = await tokenUntuk("eko@kosanmantan.id");
    await sequelize.query(`UPDATE "Users" SET "isActive"=false WHERE email='eko@kosanmantan.id'`);
    const res = await request(app).get("/me").set(auth(token));
    await sequelize.query(`UPDATE "Users" SET "isActive"=true WHERE email='eko@kosanmantan.id'`);
    expect([res.status, res.body.message]).toEqual([401, "Akun dinonaktifkan"]);
  });
});
