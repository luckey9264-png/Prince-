// PostSab — Ek Video, Sab Platform
// Prince ka project: ek jagah video daalo, saare platform par upload/schedule ho.
// Koi heavy framework nahi, sirf Node.js. Chalao: npm start
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

try { process.loadEnvFile(path.join(__dirname, ".env")); } catch (e) { /* .env na ho to bhi chale */ }

const PORT = process.env.PORT || 3000;
const UPLOADS = path.join(__dirname, "uploads");
const DATA = path.join(__dirname, "data");
const JOBS_FILE = path.join(DATA, "jobs.json");
const USERS_FILE = path.join(DATA, "users.json");
const SESSIONS_FILE = path.join(DATA, "sessions.json");
// Session cookie sign karne ke liye. Hosting par SESSION_SECRET env var set karo;
// na ho to har restart par naya secret banega aur sabko dobara login karna padega.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
// Super-admin sirf Prince: .env / hosting env var me ADMIN_EMAIL me apna email
// dalo. Jis user ka email isse match kare, wahi website ka malik (super-admin)
// hai — use koi admin se nahi hata sakta, khud bhi nahi. Code me email
// hardcode nahi. Baaki admin Prince /admin page se banata hai (role: "admin").
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const isSuperAdmin = (user) => Boolean(user && ADMIN_EMAIL && user.email === ADMIN_EMAIL);
// Malik ka Gmail admin page par aadha chhupa kar dikhao (jaise p***@gmail.com) —
// pura email kahin public nahi jana chahiye.
const maskEmail = (email) => {
  const [name, domain] = String(email || "").split("@");
  if (!name || !domain) return null;
  return name.slice(0, 1) + "***@" + domain;
};
const isAdmin = (user) => Boolean(user && (isSuperAdmin(user) || user.role === "admin"));
fs.mkdirSync(UPLOADS, { recursive: true });
fs.mkdirSync(DATA, { recursive: true });

const adapters = {
  instagram: require("./adapters/instagram"),
  youtube: require("./adapters/youtube"),
  facebook: require("./adapters/facebook"),
  threads: require("./adapters/threads"),
};

// ---------- Scheduled jobs (data/jobs.json) ----------
function loadJobs() {
  try {
    const jobs = JSON.parse(fs.readFileSync(JOBS_FILE, "utf8"));
    return Array.isArray(jobs) ? jobs : [];
  } catch (e) { return []; }
}
function saveJobs(jobs) {
  fs.writeFileSync(JOBS_FILE, JSON.stringify(jobs, null, 2));
}

// ---------- Multi-user: accounts + sessions (data/users.json, data/sessions.json) ----------
// Har user apna account banata hai, apna dashboard dekhta hai, aur apna platform
// account khud connect karega. Password kabhi plain store nahi hota —
// Node crypto scrypt se hash hota hai.
function loadJson(file, fallback) {
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return data ?? fallback;
  } catch (e) { return fallback; }
}
function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
const loadUsers = () => { const u = loadJson(USERS_FILE, []); return Array.isArray(u) ? u : []; };
const saveUsers = (users) => saveJson(USERS_FILE, users);
const loadSessions = () => { const s = loadJson(SESSIONS_FILE, []); return Array.isArray(s) ? s : []; };
const saveSessions = (sessions) => saveJson(SESSIONS_FILE, sessions);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return salt + ":" + hash;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

const PLATFORM_KEYS = ["instagram", "youtube", "facebook", "threads"];
function defaultPlatforms() {
  // Har user ka apna connection status. Asli OAuth abhi baaki hai, isliye
  // status "not_connected" hai — connect setup aane par yahi update hoga.
  return Object.fromEntries(PLATFORM_KEYS.map((k) => [k, { status: "not_connected", accountName: null }]));
}
function publicUser(user) {
  return {
    id: user.id, name: user.name, email: user.email, platforms: user.platforms,
    role: isSuperAdmin(user) ? "admin" : (user.role === "admin" ? "admin" : "user"),
    isAdmin: isAdmin(user), isSuperAdmin: isSuperAdmin(user),
  };
}

// Tracking: kab signup, kab last login, kab last active (dashboard use).
// Admin ko sirf naam/email/activity dikhta hai, password kabhi nahi.
function touchUser(userId, { login = false } = {}) {
  const users = loadUsers();
  const mine = users.find((u) => u.id === userId);
  if (!mine) return;
  const now = new Date().toISOString();
  // Har chhoti request par file na likho — activity minute me ek baar kaafi hai.
  const stale = !mine.lastActiveAt || Date.now() - Date.parse(mine.lastActiveAt) > 60000;
  if (!login && !stale) return;
  if (login) mine.lastLoginAt = now;
  mine.lastActiveAt = now;
  saveUsers(users);
}

// "Aaj" India time (IST) ke hisaab se — server kahin bhi hosted ho.
function istDay(value) {
  const t = typeof value === "number" ? value : Date.parse(value || "");
  if (Number.isNaN(t)) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(t));
}
const isTodayIST = (value) => istDay(value) === istDay(Date.now());

// Session cookie: random token + HMAC signature. Server par sirf token ka
// hash store hota hai, asli token sirf user ke browser cookie me rehta hai.
function signToken(token) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex");
}
function tokenHash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const sessions = loadSessions().filter((s) => s.expiresAt > Date.now());
  sessions.push({ tokenHash: tokenHash(token), userId, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 });
  saveSessions(sessions);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie",
    `postsab_session=${token}.${signToken(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}${secure}`);
}
function clearSession(req, res) {
  const token = sessionToken(req);
  if (token) saveSessions(loadSessions().filter((s) => s.tokenHash !== tokenHash(token)));
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `postsab_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
}
function sessionToken(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)postsab_session=([^;]+)/);
  if (!match) return null;
  const [token, signature] = decodeURIComponent(match[1]).split(".");
  if (!token || !signature) return null;
  const expected = Buffer.from(signToken(token));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  return token;
}
function currentUser(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const session = loadSessions().find((s) => s.tokenHash === tokenHash(token) && s.expiresAt > Date.now());
  if (!session) return null;
  return loadUsers().find((u) => u.id === session.userId) || null;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 1024 * 1024) { reject(new Error("Data bahut bada hai")); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); }
      catch (e) { reject(new Error("Sahi data nahi aaya")); }
    });
    req.on("error", reject);
  });
}

// Prince India (IST, UTC+5:30) me hai. Page se aaya date/time IST samajh kar
// store karte hain, chahe server kahin bhi hosted ho.
function istToEpoch(value) {
  // value: "2026-12-27T19:00" ya "2026-12-27T19:00:30" (datetime-local)
  const v = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) return NaN;
  return Date.parse(v.length === 16 ? v + ":00+05:30" : v + "+05:30");
}

async function runAdapters(videoPath, meta, platforms) {
  const results = [];
  for (const key of platforms) {
    if (!adapters[key]) continue;
    try { results.push(await adapters[key].publish(videoPath, meta)); }
    catch (e) { results.push({ platform: key, status: "error", message: String(e.message || e) }); }
  }
  return results;
}

function overallStatus(results) {
  if (results.length && results.every((r) => r.status === "published")) return "posted";
  if (results.some((r) => r.status === "not_connected")) return "not_connected";
  return "failed";
}

let checking = false;
async function runDueJobs() {
  if (checking) return;
  checking = true;
  try {
    const jobs = loadJobs();
    let changed = false;
    for (const job of jobs) {
      if (job.status !== "scheduled" || job.scheduledAtEpoch > Date.now()) continue;
      job.status = "posting";
      saveJobs(jobs);
      const meta = {
        title: job.title, description: job.description,
        keywords: job.keywords, hashtags: job.hashtags,
      };
      job.results = await runAdapters(path.join(UPLOADS, job.video), meta, job.platforms);
      job.status = overallStatus(job.results);
      job.postedAt = new Date().toISOString();
      changed = true;
      console.log("Scheduled job chala:", job.id, job.title, "->", job.status);
    }
    if (changed) saveJobs(jobs);
  } catch (e) {
    console.error("Scheduled jobs check me gadbad:", e);
  } finally { checking = false; }
}
// Har 30 second me check (minute ke andar pakad leta hai).
// Server band rehne par time nikal jaye to server chalte hi job chal jayega.
setInterval(runDueJobs, 30000);
runDueJobs();

// Chhota sa multipart parser (bina kisi package ke)
function parseMultipart(buffer, boundary) {
  const fields = {};
  let file = null;
  const sep = Buffer.from("--" + boundary);
  let start = buffer.indexOf(sep);
  while (start !== -1) {
    const headerEnd = buffer.indexOf("\r\n\r\n", start);
    if (headerEnd === -1) break;
    const header = buffer.slice(start, headerEnd).toString();
    const dataStart = headerEnd + 4;
    let end = buffer.indexOf(sep, dataStart);
    if (end === -1) break;
    const data = buffer.slice(dataStart, end - 2); // aakhri \r\n hatao
    const nameMatch = header.match(/name="([^"]+)"/);
    const fileMatch = header.match(/filename="([^"]*)"/);
    if (nameMatch) {
      if (fileMatch && fileMatch[1]) file = { filename: fileMatch[1], data };
      else {
        const key = nameMatch[1];
        const value = data.toString();
        if (fields[key]) fields[key] = [].concat(fields[key], value);
        else fields[key] = value;
      }
    }
    start = end;
    if (buffer.slice(start + sep.length, start + sep.length + 2).toString() === "--") break;
  }
  return { fields, file };
}

function sendJson(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  // Public homepage (Google ke liye) + signup/login/dashboard pages.
  // Dashboard ka page khul sakta hai, lekin uska data API login ke bina nahi
  // milta — page khud bina login wale ko login page par bhej deta hai.
  const pages = {
    "/": "index.html", "/index.html": "index.html",
    "/signup": "signup.html", "/login": "login.html", "/dashboard": "dashboard.html",
  };
  if (req.method === "GET" && pages[url.pathname]) {
    const html = fs.readFileSync(path.join(__dirname, "public", pages[url.pathname]));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  // ---------- Auth API ----------
  if (req.method === "POST" && url.pathname === "/api/signup") {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!name) throw new Error("Apna naam dalo");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Sahi email dalo");
      if (password.length < 6) throw new Error("Password kam se kam 6 character ka rakho");
      const users = loadUsers();
      if (users.some((u) => u.email === email)) {
        return sendJson(res, 409, { ok: false, error: "Is email se account pehle se hai, login karo" });
      }
      const user = {
        id: crypto.randomUUID(), name, email,
        role: email === ADMIN_EMAIL ? "admin" : "user",
        passwordHash: hashPassword(password),
        platforms: defaultPlatforms(),
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
      };
      users.push(user);
      saveUsers(users);
      createSession(res, user.id);
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    } catch (e) { return sendJson(res, 400, { ok: false, error: String(e.message || e) }); }
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    try {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const user = loadUsers().find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { ok: false, error: "Email ya password galat hai" });
      }
      touchUser(user.id, { login: true });
      createSession(res, user.id);
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    } catch (e) { return sendJson(res, 400, { ok: false, error: String(e.message || e) }); }
  }

  if (req.method === "POST" && url.pathname === "/api/logout") {
    clearSession(req, res);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET" && url.pathname === "/api/me") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Login nahi hai" });
    touchUser(user.id); // dashboard khula = active
    return sendJson(res, 200, { ok: true, user: publicUser(user) });
  }

  // ---------- Admin dashboard (super-admin Prince + uske banaye admin) ----------
  // Kitne log website use kar rahe hain aur kon kon — naam, email, activity,
  // video ginti aur platform status. Password/hash kabhi bahar nahi jata.
  if (req.method === "GET" && url.pathname === "/admin") {
    const user = currentUser(req);
    if (!user) { res.writeHead(302, { Location: "/login" }); return res.end(); }
    if (!isAdmin(user)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Ye page sirf admin ke liye hai.");
    }
    const html = fs.readFileSync(path.join(__dirname, "public", "admin.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  if (req.method === "GET" && url.pathname === "/api/admin/stats") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    if (!isAdmin(user)) return sendJson(res, 403, { ok: false, error: "Sirf admin ke liye hai" });
    touchUser(user.id);
    const users = loadUsers();
    const jobs = loadJobs();
    const jobsOf = (userId) => jobs.filter((j) => j.userId === userId);
    const byPlatform = Object.fromEntries(PLATFORM_KEYS.map((k) => [k, 0]));
    for (const job of jobs) {
      for (const key of job.platforms || []) if (key in byPlatform) byPlatform[key]++;
    }
    return sendJson(res, 200, {
      ok: true,
      me: { id: user.id, email: user.email, isSuperAdmin: isSuperAdmin(user) },
      // Malikana pehchan: ADMIN_EMAIL wala Gmail hi website ka malik hai.
      owner: { emailSet: Boolean(ADMIN_EMAIL), maskedEmail: maskEmail(ADMIN_EMAIL) },
      totals: {
        users: users.length,
        newToday: users.filter((u) => isTodayIST(u.createdAt)).length,
        activeToday: users.filter((u) => isTodayIST(u.lastActiveAt) || isTodayIST(u.lastLoginAt)).length,
        videos: jobs.length,
        scheduled: jobs.filter((j) => j.status === "scheduled").length,
        posted: jobs.filter((j) => j.status === "posted").length,
        byPlatform,
      },
      users: users
        .slice()
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
        .map((u) => {
          const mine = jobsOf(u.id);
          return {
            id: u.id, name: u.name, email: u.email,
            role: isSuperAdmin(u) ? "admin" : (u.role === "admin" ? "admin" : "user"),
            isAdmin: isAdmin(u), isSuperAdmin: isSuperAdmin(u),
            createdAt: u.createdAt || null,
            lastLoginAt: u.lastLoginAt || null,
            lastActiveAt: u.lastActiveAt || null,
            videos: mine.length,
            scheduled: mine.filter((j) => j.status === "scheduled").length,
            posted: mine.filter((j) => j.status === "posted").length,
            platforms: Object.fromEntries(PLATFORM_KEYS.map((k) => {
              const conn = (u.platforms || {})[k] || {};
              return [k, { status: conn.status || "not_connected", accountName: conn.accountName || null }];
            })),
          };
        }),
    });
  }

  // Dusre ko admin banao / hatao (sirf admin kar sakta hai).
  // Suraksha: super-admin (ADMIN_EMAIL wala malik) ko koi nahi hata sakta,
  // koi khud ko admin se nahi hata sakta, aur admin HATANA sirf super-admin
  // kar sakta hai — naya admin dusre admin ko nahi hata payega.
  if (req.method === "POST" && url.pathname === "/api/admin/role") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    if (!isAdmin(user)) return sendJson(res, 403, { ok: false, error: "Sirf admin hi dusre ko admin bana sakta hai" });
    try {
      const body = await readJsonBody(req);
      const role = String(body.role || "");
      if (role !== "admin" && role !== "user") throw new Error("Role sahi choose karo");
      const users = loadUsers();
      const email = String(body.email || "").trim().toLowerCase();
      const target = body.userId
        ? users.find((u) => u.id === String(body.userId))
        : users.find((u) => u.email === email);
      if (!target) {
        return sendJson(res, 404, {
          ok: false,
          error: email
            ? "Is email ka account nahi hai — pehle usse PostSab par signup karwao, phir admin banao."
            : "User nahi mila",
        });
      }
      if (isSuperAdmin(target)) {
        return sendJson(res, 403, { ok: false, error: "Super-admin (website malik) ko admin se nahi hataya ja sakta." });
      }
      if (target.id === user.id && role === "user") {
        return sendJson(res, 403, { ok: false, error: "Tum khud ko admin se nahi hata sakte." });
      }
      if (role === "user" && !isSuperAdmin(user)) {
        return sendJson(res, 403, { ok: false, error: "Admin hatana sirf super-admin (website malik) kar sakta hai." });
      }
      target.role = role;
      saveUsers(users);
      return sendJson(res, 200, {
        ok: true,
        message: role === "admin"
          ? target.name + " (" + target.email + ") ab admin hai. Use /admin page dikhega."
          : target.name + " (" + target.email + ") ko admin se hata diya.",
        user: { id: target.id, name: target.name, email: target.email, role: target.role },
      });
    } catch (e) { return sendJson(res, 400, { ok: false, error: String(e.message || e) }); }
  }

  // Mere Platform: har user ka apna connection status.
  // Asli OAuth connect abhi baaki hai — button dabane par saaf status milta
  // hai, jhootha "connected" nahi dikhate.
  if (req.method === "GET" && url.pathname === "/api/platforms") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    return sendJson(res, 200, { ok: true, platforms: user.platforms || defaultPlatforms() });
  }
  if (req.method === "POST" && url.pathname === "/api/platforms/connect") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    try {
      const body = await readJsonBody(req);
      const key = String(body.platform || "");
      if (!PLATFORM_KEYS.includes(key)) throw new Error("Platform sahi choose karo");
      const users = loadUsers();
      const mine = users.find((u) => u.id === user.id);
      mine.platforms = mine.platforms || defaultPlatforms();
      mine.platforms[key] = { status: "setup_baaki", accountName: null, updatedAt: new Date().toISOString() };
      saveUsers(users);
      return sendJson(res, 200, {
        ok: true, platform: key, status: "setup_baaki",
        message: "Connect setup abhi baaki hai — jald aa raha hai. Har user apna platform account khud connect karega.",
      });
    } catch (e) { return sendJson(res, 400, { ok: false, error: String(e.message || e) }); }
  }

  // Google search (SEO) ke liye: robots.txt aur sitemap.xml
  if (req.method === "GET" && url.pathname === "/robots.txt") {
    const txt = fs.readFileSync(path.join(__dirname, "public", "robots.txt"));
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end(txt);
  }
  if (req.method === "GET" && url.pathname === "/sitemap.xml") {
    const xml = fs.readFileSync(path.join(__dirname, "public", "sitemap.xml"));
    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    return res.end(xml);
  }

  // Meri Scheduled Videos ki list — sirf login user ki apni.
  // Bina userId wale purane (multi-user se pehle ke) jobs kisi ko nahi dikhte.
  if (req.method === "GET" && url.pathname === "/api/jobs") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    const jobs = loadJobs()
      .filter((j) => j.userId === user.id)
      .sort((a, b) => a.scheduledAtEpoch - b.scheduledAtEpoch);
    return sendJson(res, 200, { ok: true, jobs });
  }

  // Scheduled job cancel karo (list se hat jayega, video file bhi) — sirf apna job
  if ((req.method === "POST" || req.method === "DELETE") && url.pathname === "/api/jobs/cancel") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    const id = url.searchParams.get("id");
    const jobs = loadJobs();
    const idx = jobs.findIndex((j) => j.id === id && j.userId === user.id);
    if (idx === -1) return sendJson(res, 404, { ok: false, error: "Job nahi mila" });
    if (jobs[idx].status !== "scheduled") {
      return sendJson(res, 400, { ok: false, error: "Ye job ab cancel nahi ho sakta, status: " + jobs[idx].status });
    }
    const [removed] = jobs.splice(idx, 1);
    saveJobs(jobs);
    try { fs.unlinkSync(path.join(UPLOADS, removed.video)); } catch (e) { /* file na ho to bhi theek */ }
    return sendJson(res, 200, { ok: true, cancelled: removed.id });
  }

  if (req.method === "POST" && url.pathname === "/api/publish") {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { ok: false, error: "Pehle login karo" });
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      try {
        const boundary = (req.headers["content-type"] || "").split("boundary=")[1];
        if (!boundary) throw new Error("Video file nahi mili");
        const { fields, file } = parseMultipart(Buffer.concat(chunks), boundary);
        if (!file) throw new Error("Pehle video choose karo");
        // Title/description/keywords/hashtags Prince khud apne paas se dalta hai —
        // system khud kuch nahi banata, bas saaf karke adapters ko deta hai.
        const keywords = String(fields.keywords || "")
          .split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
        const hashtags = String(fields.hashtags || "")
          .split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)
          .map((s) => (s.startsWith("#") ? s : "#" + s));
        const meta = {
          userId: user.id, // adapter aage chal kar isi user ka platform connection use karega
          title: String(fields.title || "").trim(),
          description: String(fields.description || "").trim(),
          keywords,
          hashtags,
        };
        const chosen = [].concat(fields.platforms || []).filter((k) => adapters[k]);
        if (!chosen.length) throw new Error("Kam se kam ek platform choose karo");

        const safeName = Date.now() + "-" + path.basename(file.filename).replace(/[^\w.\-]/g, "_");
        const videoPath = path.join(UPLOADS, safeName);
        fs.writeFileSync(videoPath, file.data);

        // Schedule mode: date/time IST ke hisaab se, job save karke ruk jao.
        if (String(fields.mode || "") === "schedule") {
          const epoch = istToEpoch(fields.schedule_at);
          if (Number.isNaN(epoch)) {
            try { fs.unlinkSync(videoPath); } catch (e) {}
            throw new Error("Schedule ki date/time sahi se choose karo");
          }
          if (epoch <= Date.now()) {
            try { fs.unlinkSync(videoPath); } catch (e) {}
            throw new Error("Schedule ka time aane wala rakho, beeta hua time nahi chalega");
          }
          const job = {
            id: crypto.randomUUID(),
            userId: user.id,
            video: safeName,
            title: meta.title,
            description: meta.description,
            keywords: meta.keywords,
            hashtags: meta.hashtags,
            platforms: chosen,
            scheduledAt: String(fields.schedule_at).trim() + " IST",
            scheduledAtEpoch: epoch,
            status: "scheduled",
            results: [],
            createdAt: new Date().toISOString(),
          };
          const jobs = loadJobs();
          jobs.push(job);
          saveJobs(jobs);
          touchUser(user.id);
          return sendJson(res, 200, { ok: true, scheduled: true, job });
        }

        // Abhi post karo — record jobs me bhi rakho taaki admin ginti sahi rahe
        const results = await runAdapters(videoPath, meta, chosen);
        const now = new Date();
        const jobs = loadJobs();
        jobs.push({
          id: crypto.randomUUID(), userId: user.id, video: safeName,
          title: meta.title, description: meta.description,
          keywords: meta.keywords, hashtags: meta.hashtags,
          platforms: chosen,
          scheduledAt: now.toISOString() + " (abhi post)",
          scheduledAtEpoch: now.getTime(),
          status: overallStatus(results), results,
          createdAt: now.toISOString(), postedAt: now.toISOString(),
        });
        saveJobs(jobs);
        touchUser(user.id);
        sendJson(res, 200, { ok: true, scheduled: false, video: safeName, meta, results });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: String(e.message || e) });
      }
    });
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Nahi mila");
});

// 0.0.0.0 par listen — Render jaise hosting ke liye zaroori hai.
server.listen(PORT, "0.0.0.0", () => console.log("PostSab chal raha hai: http://localhost:" + PORT));
