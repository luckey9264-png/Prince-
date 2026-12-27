// OnePost — Ek Video, Sab Platform
// Prince ka project: ek video post karo, saare platform par upload ho.
// Koi heavy framework nahi, sirf Node.js. Chalao: npm start
const http = require("http");
const fs = require("fs");
const path = require("path");

try { process.loadEnvFile(path.join(__dirname, ".env")); } catch (e) { /* .env na ho to bhi chale */ }

const PORT = process.env.PORT || 3000;
const UPLOADS = path.join(__dirname, "uploads");
fs.mkdirSync(UPLOADS, { recursive: true });

const adapters = {
  instagram: require("./adapters/instagram"),
  youtube: require("./adapters/youtube"),
  facebook: require("./adapters/facebook"),
  threads: require("./adapters/threads"),
};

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

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const html = fs.readFileSync(path.join(__dirname, "public", "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }
  if (req.method === "POST" && req.url === "/api/publish") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      try {
        const boundary = (req.headers["content-type"] || "").split("boundary=")[1];
        if (!boundary) throw new Error("Video file nahi mili");
        const { fields, file } = parseMultipart(Buffer.concat(chunks), boundary);
        if (!file) throw new Error("Pehle video choose karo");
        const safeName = Date.now() + "-" + path.basename(file.filename).replace(/[^\w.\-]/g, "_");
        const videoPath = path.join(UPLOADS, safeName);
        fs.writeFileSync(videoPath, file.data);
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
        const chosen = [].concat(fields.platforms || []);
        const results = [];
        for (const key of chosen) {
          if (!adapters[key]) continue;
          try { results.push(await adapters[key].publish(videoPath, meta)); }
          catch (e) { results.push({ platform: key, status: "error", message: String(e.message || e) }); }
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, video: safeName, meta, results }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
      }
    });
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Nahi mila");
});

server.listen(PORT, () => console.log("OnePost chal raha hai: http://localhost:" + PORT));
