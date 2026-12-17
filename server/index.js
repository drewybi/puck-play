"use strict";

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const PORT = Number(process.env.PORT) || 10000;
const DATABASE_URL = process.env.DATABASE_URL || "";
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString("hex");
const SCHEMA = /^[a-z_][a-z0-9_]*$/i.test(process.env.DB_SCHEMA || "")
  ? process.env.DB_SCHEMA
  : "puck_play";

if (!DATABASE_URL) {
  console.error("FATAL: DATABASE_URL is not set");
  process.exit(1);
}

const useSsl = /\.render\.com/i.test(DATABASE_URL) || /sslmode=require/i.test(DATABASE_URL);
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

const T = {
  users: SCHEMA + ".users",
  plays: SCHEMA + ".coach_plays",
  rotations: SCHEMA + ".coach_rotations",
  plans: SCHEMA + ".coach_plans"
};

async function initDb() {
  await pool.query("CREATE SCHEMA IF NOT EXISTS " + SCHEMA);
  await pool.query(
    "CREATE TABLE IF NOT EXISTS " + T.users + " (" +
    "id SERIAL PRIMARY KEY, " +
    "email TEXT NOT NULL UNIQUE, " +
    "name TEXT NOT NULL, " +
    "team_name TEXT NOT NULL DEFAULT '', " +
    "password_hash TEXT NOT NULL, " +
    "created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
  );
  await pool.query(
    "CREATE TABLE IF NOT EXISTS " + T.plays + " (" +
    "user_id INTEGER NOT NULL REFERENCES " + T.users + "(id) ON DELETE CASCADE, " +
    "play_id TEXT NOT NULL, " +
    "name TEXT NOT NULL, " +
    "category TEXT NOT NULL DEFAULT 'custom', " +
    "data_json JSONB NOT NULL, " +
    "updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), " +
    "PRIMARY KEY (user_id, play_id))"
  );
  await pool.query(
    "CREATE TABLE IF NOT EXISTS " + T.rotations + " (" +
    "user_id INTEGER NOT NULL REFERENCES " + T.users + "(id) ON DELETE CASCADE, " +
    "rotation_id TEXT NOT NULL, " +
    "name TEXT NOT NULL, " +
    "data_json JSONB NOT NULL, " +
    "updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), " +
    "PRIMARY KEY (user_id, rotation_id))"
  );
  await pool.query(
    "CREATE TABLE IF NOT EXISTS " + T.plans + " (" +
    "user_id INTEGER NOT NULL REFERENCES " + T.users + "(id) ON DELETE CASCADE, " +
    "plan_id TEXT NOT NULL, " +
    "title TEXT NOT NULL, " +
    "data_json JSONB NOT NULL, " +
    "updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), " +
    "PRIMARY KEY (user_id, plan_id))"
  );
}

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve(salt + ":" + derived.toString("hex"));
    });
  });
}

function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    const parts = String(stored || "").split(":");
    if (parts.length !== 2) return resolve(false);
    const salt = parts[0];
    const expected = Buffer.from(parts[1], "hex");
    crypto.scrypt(password, salt, expected.length, (err, derived) => {
      if (err) return reject(err);
      if (derived.length !== expected.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derived, expected));
    });
  });
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(str) {
  let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Buffer.from(s, "base64");
}

function signToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30
  };
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest());
  return body + "." + sig;
}

function verifyToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return null;
  const body = parts[0];
  const sig = parts[1];
  const expected = b64url(crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(unb64url(body).toString("utf8"));
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    teamName: row.team_name || "",
    createdAt: row.created_at
  };
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

const allowedOrigin = (origin) => {
  if (!origin) return true;
  if (origin === "https://puck-play.onrender.com") return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  const extra = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return extra.includes(origin);
};

app.use(cors({
  origin: (origin, cb) => cb(null, allowedOrigin(origin)),
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  maxAge: 86400
}));

async function requireAuth(req, res, next) {
  const hdr = req.headers.authorization || "";
  const m = /^Bearer\s+(.+)$/i.exec(hdr);
  if (!m) return res.status(401).json({ error: "Authentication required" });
  const payload = verifyToken(m[1].trim());
  if (!payload) return res.status(401).json({ error: "Invalid or expired session" });
  try {
    const { rows } = await pool.query(
      "SELECT id, email, name, team_name, created_at FROM " + T.users + " WHERE id = $1",
      [payload.sub]
    );
    if (!rows.length) return res.status(401).json({ error: "Account not found" });
    req.user = rows[0];
    next();
  } catch (err) {
    console.error("Auth lookup error:", err);
    res.status(500).json({ error: "Server error" });
  }
}

async function fetchRecords(userId) {
  const [plays, rotations, plans] = await Promise.all([
    pool.query("SELECT play_id, name, category, data_json, updated_at FROM " + T.plays + " WHERE user_id = $1 ORDER BY updated_at DESC", [userId]),
    pool.query("SELECT rotation_id, name, data_json, updated_at FROM " + T.rotations + " WHERE user_id = $1 ORDER BY updated_at DESC", [userId]),
    pool.query("SELECT plan_id, title, data_json, updated_at FROM " + T.plans + " WHERE user_id = $1 ORDER BY updated_at DESC", [userId])
  ]);
  return {
    plays: plays.rows.map((r) => Object.assign({}, r.data_json, { id: r.play_id, name: r.name, category: r.category, updatedAt: r.updated_at })),
    rotations: rotations.rows.map((r) => Object.assign({}, r.data_json, { id: r.rotation_id, title: r.name, updatedAt: r.updated_at })),
    plans: plans.rows.map((r) => Object.assign({}, r.data_json, { id: r.plan_id, title: r.title, updatedAt: r.updated_at }))
  };
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, service: "puck-play-api", db: "connected" });
  } catch (err) {
    console.error("Health check failed:", err.message);
    res.status(500).json({ ok: false, error: "Database unavailable" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  const name = String((req.body && req.body.name) || "").trim().slice(0, 80);
  const email = String((req.body && req.body.email) || "").trim().toLowerCase().slice(0, 160);
  const password = String((req.body && req.body.password) || "");
  const teamName = String((req.body && req.body.teamName) || "").trim().slice(0, 80);

  if (!name) return res.status(400).json({ error: "Name is required" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Valid email is required" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

  try {
    const hash = await hashPassword(password);
    const { rows } = await pool.query(
      "INSERT INTO " + T.users + " (email, name, team_name, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, email, name, team_name, created_at",
      [email, name, teamName, hash]
    );
    const user = publicUser(rows[0]);
    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "An account with this email already exists" });
    console.error("Register error:", err);
    res.status(500).json({ error: "Could not create account" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const email = String((req.body && req.body.email) || "").trim().toLowerCase();
  const password = String((req.body && req.body.password) || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

  try {
    const { rows } = await pool.query(
      "SELECT id, email, name, team_name, password_hash, created_at FROM " + T.users + " WHERE email = $1",
      [email]
    );
    if (!rows.length) return res.status(401).json({ error: "Invalid email or password" });
    const ok = await verifyPassword(password, rows[0].password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password" });
    const user = publicUser(rows[0]);
    res.json({ token: signToken(user), user });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.delete("/api/auth/me", requireAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM " + T.users + " WHERE id = $1", [req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete account error:", err);
    res.status(500).json({ error: "Could not delete account" });
  }
});

app.get("/api/records", requireAuth, async (req, res) => {
  try {
    const data = await fetchRecords(req.user.id);
    res.json(data);
  } catch (err) {
    console.error("Fetch records error:", err);
    res.status(500).json({ error: "Could not load records" });
  }
});

app.put("/api/plays/:playId", requireAuth, async (req, res) => {
  const playId = String(req.params.playId || "").trim().slice(0, 120);
  const body = req.body && typeof req.body === "object" ? req.body : null;
  if (!playId || !body) return res.status(400).json({ error: "Invalid play payload" });
  const name = String(body.name || "Untitled play").trim().slice(0, 120);
  const category = String(body.category || "custom").trim().slice(0, 40);
  const clean = Object.assign({}, body, { id: playId, name, category });
  try {
    await pool.query(
      "INSERT INTO " + T.plays + " (user_id, play_id, name, category, data_json, updated_at) " +
      "VALUES ($1, $2, $3, $4, $5::jsonb, NOW()) " +
      "ON CONFLICT (user_id, play_id) DO UPDATE " +
      "SET name = EXCLUDED.name, category = EXCLUDED.category, data_json = EXCLUDED.data_json, updated_at = NOW()",
      [req.user.id, playId, name, category, JSON.stringify(clean)]
    );
    res.json({ ok: true, id: playId });
  } catch (err) {
    console.error("Save play error:", err);
    res.status(500).json({ error: "Could not save play" });
  }
});

app.delete("/api/plays/:playId", requireAuth, async (req, res) => {
  const playId = String(req.params.playId || "").trim();
  try {
    await pool.query("DELETE FROM " + T.plays + " WHERE user_id = $1 AND play_id = $2", [req.user.id, playId]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete play error:", err);
    res.status(500).json({ error: "Could not delete play" });
  }
});

app.put("/api/rotations/:rotationId", requireAuth, async (req, res) => {
  const rotationId = String(req.params.rotationId || "").trim().slice(0, 120);
  const body = req.body && typeof req.body === "object" ? req.body : null;
  if (!rotationId || !body) return res.status(400).json({ error: "Invalid rotation payload" });
  const name = String(body.title || body.name || "Untitled rotation").trim().slice(0, 120);
  const clean = Object.assign({}, body, { id: rotationId, title: name });
  try {
    await pool.query(
      "INSERT INTO " + T.rotations + " (user_id, rotation_id, name, data_json, updated_at) " +
      "VALUES ($1, $2, $3, $4::jsonb, NOW()) " +
      "ON CONFLICT (user_id, rotation_id) DO UPDATE " +
      "SET name = EXCLUDED.name, data_json = EXCLUDED.data_json, updated_at = NOW()",
      [req.user.id, rotationId, name, JSON.stringify(clean)]
    );
    res.json({ ok: true, id: rotationId });
  } catch (err) {
    console.error("Save rotation error:", err);
    res.status(500).json({ error: "Could not save rotation" });
  }
});

app.delete("/api/rotations/:rotationId", requireAuth, async (req, res) => {
  const rotationId = String(req.params.rotationId || "").trim();
  try {
    await pool.query("DELETE FROM " + T.rotations + " WHERE user_id = $1 AND rotation_id = $2", [req.user.id, rotationId]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete rotation error:", err);
    res.status(500).json({ error: "Could not delete rotation" });
  }
});

app.put("/api/plans/:planId", requireAuth, async (req, res) => {
  const planId = String(req.params.planId || "").trim().slice(0, 120);
  const body = req.body && typeof req.body === "object" ? req.body : null;
  if (!planId || !body) return res.status(400).json({ error: "Invalid plan payload" });
  const title = String(body.title || (body.plan && body.plan.title) || "Practice plan").trim().slice(0, 120);
  const clean = Object.assign({}, body, { id: planId, title });
  try {
    await pool.query(
      "INSERT INTO " + T.plans + " (user_id, plan_id, title, data_json, updated_at) " +
      "VALUES ($1, $2, $3, $4::jsonb, NOW()) " +
      "ON CONFLICT (user_id, plan_id) DO UPDATE " +
      "SET title = EXCLUDED.title, data_json = EXCLUDED.data_json, updated_at = NOW()",
      [req.user.id, planId, title, JSON.stringify(clean)]
    );
    res.json({ ok: true, id: planId });
  } catch (err) {
    console.error("Save plan error:", err);
    res.status(500).json({ error: "Could not save plan" });
  }
});

app.delete("/api/plans/:planId", requireAuth, async (req, res) => {
  const planId = String(req.params.planId || "").trim();
  try {
    await pool.query("DELETE FROM " + T.plans + " WHERE user_id = $1 AND plan_id = $2", [req.user.id, planId]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete plan error:", err);
    res.status(500).json({ error: "Could not delete plan" });
  }
});

app.post("/api/sync/import", requireAuth, async (req, res) => {
  const plays = Array.isArray(req.body && req.body.plays) ? req.body.plays.slice(0, 200) : [];
  const rotations = Array.isArray(req.body && req.body.rotations) ? req.body.rotations.slice(0, 200) : [];
  const plans = Array.isArray(req.body && req.body.plans) ? req.body.plans.slice(0, 200) : [];

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const p of plays) {
      if (!p || !p.id) continue;
      const pid = String(p.id).trim().slice(0, 120);
      const name = String(p.name || "Untitled play").trim().slice(0, 120);
      const category = String(p.category || "custom").trim().slice(0, 40);
      await client.query(
        "INSERT INTO " + T.plays + " (user_id, play_id, name, category, data_json, updated_at) " +
        "VALUES ($1, $2, $3, $4, $5::jsonb, NOW()) " +
        "ON CONFLICT (user_id, play_id) DO NOTHING",
        [req.user.id, pid, name, category, JSON.stringify(Object.assign({}, p, { id: pid, name, category }))]
      );
    }
    for (const r of rotations) {
      if (!r || !r.id) continue;
      const rid = String(r.id).trim().slice(0, 120);
      const name = String(r.title || r.name || "Untitled rotation").trim().slice(0, 120);
      await client.query(
        "INSERT INTO " + T.rotations + " (user_id, rotation_id, name, data_json, updated_at) " +
        "VALUES ($1, $2, $3, $4::jsonb, NOW()) " +
        "ON CONFLICT (user_id, rotation_id) DO NOTHING",
        [req.user.id, rid, name, JSON.stringify(Object.assign({}, r, { id: rid, title: name }))]
      );
    }
    for (const pl of plans) {
      if (!pl || !pl.id) continue;
      const plid = String(pl.id).trim().slice(0, 120);
      const title = String(pl.title || (pl.plan && pl.plan.title) || "Practice plan").trim().slice(0, 120);
      await client.query(
        "INSERT INTO " + T.plans + " (user_id, plan_id, title, data_json, updated_at) " +
        "VALUES ($1, $2, $3, $4::jsonb, NOW()) " +
        "ON CONFLICT (user_id, plan_id) DO NOTHING",
        [req.user.id, plid, title, JSON.stringify(Object.assign({}, pl, { id: plid, title }))]
      );
    }
    await client.query("COMMIT");
    const merged = await fetchRecords(req.user.id);
    res.json(merged);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Import sync error:", err);
    res.status(500).json({ error: "Could not sync records" });
  } finally {
    client.release();
  }
});

initDb()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log("puck-play-api listening on :" + PORT + " (schema: " + SCHEMA + ")");
    });
  })
  .catch((err) => {
    console.error("Database init failed:", err);
    process.exit(1);
  });
