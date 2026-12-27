// OnePost — Ek Video, Sab Platform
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

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    const html = fs.readFileSync(path.join(__dirname, "public", "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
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

  // Meri Scheduled Videos ki list
  if (req.method === "GET" && url.pathname === "/api/jobs") {
    const jobs = loadJobs().sort((a, b) => a.scheduledAtEpoch - b.scheduledAtEpoch);
    return sendJson(res, 200, { ok: true, jobs });
  }

  // Scheduled job cancel karo (list se hat jayega, video file bhi)
  if ((req.method === "POST" || req.method === "DELETE") && url.pathname === "/api/jobs/cancel") {
    const id = url.searchParams.get("id");
    const jobs = loadJobs();
    const idx = jobs.findIndex((j) => j.id === id);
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
          return sendJson(res, 200, { ok: true, scheduled: true, job });
        }

        // Abhi post karo
        const results = await runAdapters(videoPath, meta, chosen);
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
server.listen(PORT, "0.0.0.0", () => console.log("OnePost chal raha hai: http://localhost:" + PORT));
