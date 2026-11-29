const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { createVideoAnalysisRouter } = require("./videoAnalysis");

const preferredPort = Number(process.argv[2] || process.env.PORT || 5180);
const usaSwimmingMemberId = "9DCE8A4B52EF4A";
const usaSwimmingEvents = [
  [25, "FR"], [50, "FR"], [100, "FR"], [200, "FR"], [400, "FR"], [500, "FR"], [800, "FR"], [1000, "FR"], [1500, "FR"], [1650, "FR"],
  [25, "BK"], [50, "BK"], [100, "BK"], [200, "BK"],
  [25, "BR"], [50, "BR"], [100, "BR"], [200, "BR"],
  [25, "FL"], [50, "FL"], [100, "FL"], [200, "FL"],
  [100, "IM"], [200, "IM"], [400, "IM"]
];
const handleVideoAnalysis = createVideoAnalysisRouter();
const compressedPublicFiles=new Map();

const publicFiles = {
  "/manifest.webmanifest": {path:path.join(__dirname,"manifest.webmanifest"),type:"application/manifest+json"},
  "/app-sw.js": {path:path.join(__dirname,"app-sw.js"),type:"text/javascript; charset=utf-8"},
  "/mobile-app.js": {path:path.join(__dirname,"mobile-app.js"),type:"text/javascript; charset=utf-8"},
  "/mobile-app.css": {path:path.join(__dirname,"mobile-app.css"),type:"text/css; charset=utf-8"},
  "/ui-media/app-icon-180.png": {path:path.join(__dirname,"ui-media/app-icon-180.png"),type:"image/png"},
  "/ui-media/app-icon-192.png": {path:path.join(__dirname,"ui-media/app-icon-192.png"),type:"image/png"},
  "/ui-media/app-icon-512.png": {path:path.join(__dirname,"ui-media/app-icon-512.png"),type:"image/png"},
  "/favorite-refresh.js": { path:path.join(__dirname,"favorite-refresh.js"), type:"text/javascript; charset=utf-8" },
  "/video-analysis-client.js": { path:path.join(__dirname,"video-analysis-client.js"), type:"text/javascript; charset=utf-8" },
  "/imx-imr-data.json": { path:path.join(__dirname,"imx-imr-data.json"), type:"application/json; charset=utf-8" },
  "/imx-imr.js": { path:path.join(__dirname,"imx-imr.js"), type:"text/javascript; charset=utf-8" },
  "/training-arcade.js": { path:path.join(__dirname,"training-arcade.js"), type:"text/javascript; charset=utf-8" },
  "/training-games.js": { path:path.join(__dirname,"training-games.js"), type:"text/javascript; charset=utf-8" },
  "/reaction-game.js": { path:path.join(__dirname,"reaction-game.js"), type:"text/javascript; charset=utf-8" },
  "/pool-intro.js": { path:path.join(__dirname,"pool-intro.js"), type:"text/javascript; charset=utf-8" },
  "/rankings-worker.js": { path:path.join(__dirname,"rankings-worker.js"), type:"text/javascript; charset=utf-8" },
  "/relay-engine.js": { path:path.join(__dirname,"relay-engine.js"), type:"text/javascript; charset=utf-8" },
  "/rankings-dashboard.js": { path:path.join(__dirname,"rankings-dashboard.js"), type:"text/javascript; charset=utf-8" },
  "/rankings-engine.js": { path:path.join(__dirname,"rankings-engine.js"), type:"text/javascript; charset=utf-8" },
  "/motion.js": { path:path.join(__dirname,"motion.js"), type:"text/javascript; charset=utf-8" },
  "/fluid-engine.js": { path:path.join(__dirname,"fluid-engine.js"), type:"text/javascript; charset=utf-8" },
  "/history-worker.js": { path:path.join(__dirname,"history-worker.js"), type:"text/javascript; charset=utf-8" },
  "/swimmer-ui.js": { path:path.join(__dirname,"swimmer-ui.js"), type:"text/javascript; charset=utf-8" },
  "/performance.css": { path:path.join(__dirname,"performance.css"), type:"text/css; charset=utf-8" },
  "/ui-media/pool.jpg": { path: path.join(__dirname,"ui-media/pool.jpg"), type:"image/jpeg" },
  "/upcoming-meets.js": { path: path.join(__dirname,"upcoming-meets.js"), type:"text/javascript; charset=utf-8" },
  "/insights-engine.js": { path: path.join(__dirname, "insights-engine.js"), type: "text/javascript; charset=utf-8" },
  "/time-standards.json": { path: path.join(__dirname, "time-standards.json"), type: "application/json; charset=utf-8" },
  "/standards-engine.js": { path: path.join(__dirname, "standards-engine.js"), type: "text/javascript; charset=utf-8" },
  "/swimmer-roster.json": { path: path.join(__dirname, "swimmer-roster.json"), type: "application/json; charset=utf-8" },
  "/": { path: path.join(__dirname, "index.html"), type: "text/html; charset=utf-8" },
  "/index.html": { path: path.join(__dirname, "index.html"), type: "text/html; charset=utf-8" },
  "/datahub-history.json": { path: path.join(__dirname, "datahub-history.json"), type: "application/json; charset=utf-8" },
  "/datahub-refresh-status.json": { path: path.join(__dirname, "datahub-refresh-status.json"), type: "application/json; charset=utf-8" }
};

const server = http.createServer(async (req, res) => {
  for (const [name, value] of Object.entries(responseHeaders({}))) {
    res.setHeader(name, value);
  }
  const host = req.headers.host || "localhost";
  const requestUrl = new URL(req.url, `http://${host}`);
  const urlPath = decodeURIComponent(requestUrl.pathname);
  if(urlPath==='/rankings-dashboard.html'){
    const template=fs.readFileSync(path.join(__dirname,'western-zone-dashboard/index.html'),'utf8');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end(require('./rankings-dashboard').shell(template));return;
  }

  if (urlPath === "/healthz") {
    sendJson(res, 200, { ok: true, service: "laneline", checkedAt: new Date().toISOString() });
    return;
  }

  if (urlPath.startsWith("/api/video-analysis")) {
    const handled = await handleVideoAnalysis(req, res, requestUrl);
    if (handled) return;
  }

  if (urlPath.startsWith('/api/usa-swimming/') && !process.env.USA_SWIMMING_AUTHORIZATION) {
    sendJson(res,503,{error:'USA Swimming refresh requires configured server authorization. Saved results remain available.'});
    return;
  }
  if (urlPath === "/api/usa-swimming/best-times") {
    const memberId = requestUrl.searchParams.get("memberId") || usaSwimmingMemberId;
    try {
      const bestTimes = await fetchUsaSwimmingBestTimes(memberId);
      sendJson(res, 200, { memberId, bestTimes, checkedAt: new Date().toISOString() });
    } catch (error) {
      sendJson(res, [401,403,429].includes(error.status)?error.status:502, { error: "Could not refresh USA Swimming best times.", details: error.message });
    }
    return;
  }

  if (urlPath === "/api/usa-swimming/time-history") {
    const memberId = requestUrl.searchParams.get("memberId") || usaSwimmingMemberId;
    try {
      const timeHistory = await fetchUsaSwimmingTimeHistory(memberId);
      sendJson(res, 200, { memberId, timeHistory, checkedAt: new Date().toISOString() });
    } catch (error) {
      sendJson(res, [401,403,429].includes(error.status)?error.status:502, { error: "Could not refresh USA Swimming time history.", details: error.message });
    }
    return;
  }

  if (urlPath === "/api/swimcloud/best-times") {
    const profile = requestUrl.searchParams.get("profile");
    if (!profile) {
      sendJson(res, 400, { error: "Missing Swimcloud profile ID or URL." });
      return;
    }
    try {
      const bestTimes = await fetchSwimcloudBestTimes(profile);
      sendJson(res, 200, { profile: normalizeSwimcloudProfile(profile), bestTimes, checkedAt: new Date().toISOString() });
    } catch (error) {
      sendJson(res, 502, { error: "Could not refresh Swimcloud best times.", details: error.message });
    }
    return;
  }

  const publicFile = publicFiles[urlPath];
  if (!publicFile) {
    sendText(res, 404, "Not found");
    return;
  }

  fs.stat(publicFile.path,(statError,stat)=>{
    if(statError){sendText(res,404,"Not found");return;}
    const etag='"'+stat.size.toString(16)+'-'+Math.trunc(stat.mtimeMs).toString(16)+'"';
    const headers={"Content-Type":publicFile.type,"Cache-Control":"no-cache",ETag:etag,Vary:"Accept-Encoding"};
    if(req.headers['if-none-match']===etag){res.writeHead(304,responseHeaders(headers));res.end();return;}
    const acceptsGzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
    const cached=compressedPublicFiles.get(publicFile.path);
    if(acceptsGzip&&cached?.etag===etag){res.writeHead(200,responseHeaders({...headers,'Content-Encoding':'gzip'}));res.end(cached.data);return;}
  fs.readFile(publicFile.path, (error, data) => {
    if (error) {
      sendText(res, 404, "Not found");
      return;
    }
    if(data.length>2048&&/json|javascript|text\//.test(publicFile.type)&&acceptsGzip){
      zlib.gzip(data,{level:4},(error,compressed)=>{
        if(error){res.writeHead(200,responseHeaders(headers));res.end(data);return;}
        compressedPublicFiles.set(publicFile.path,{etag,data:compressed});
        if(compressedPublicFiles.size>32)compressedPublicFiles.delete(compressedPublicFiles.keys().next().value);
        res.writeHead(200,responseHeaders({...headers,'Content-Encoding':'gzip'}));res.end(compressed);
      });
    }else{res.writeHead(200,responseHeaders(headers));res.end(data);}
  });
  });
});

function sendJson(res, status, value) {
  res.writeHead(status, responseHeaders({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0"
  }));
  res.end(JSON.stringify(value));
}

function sendText(res, status, value) {
  res.writeHead(status, responseHeaders({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store, max-age=0"
  }));
  res.end(value);
}

function responseHeaders(headers) {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    ...headers
  };
}

function makeDeviceId() {
  const raw = Buffer.from(`Win32 - Google Inc. - LaneLine - ${Date.now()}`).toString("base64");
  return raw.slice(0, 15) + raw.slice(0, 5) + raw.slice(15);
}

function requestJson(url, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const parsed = new URL(url);
    const headers = {
      "Accept": "application/json",
      "Content-Type": "application/json",
      "Device-Id": makeDeviceId(),
      "AppName": "DataHub",
      "Usas-Sub-Id": "Anonymous",
      "Origin": "https://data.usaswimming.org",
      "Referer": "https://data.usaswimming.org/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
    };
    if (payload) headers["Content-Length"] = Buffer.byteLength(payload);
    if (process.env.USA_SWIMMING_AUTHORIZATION) headers.Authorization = process.env.USA_SWIMMING_AUTHORIZATION;
    const req = https.request({
      method: payload ? "POST" : "GET",
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      headers
    }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { data += chunk; });
      response.on("end", () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          const error=new Error(`USA Swimming returned ${response.statusCode}: ${data.slice(0,250)}`);
          error.status=response.statusCode;
          reject(error);
          return;
        }
        try {
          resolve(data ? JSON.parse(data) : null);
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error("USA Swimming request timed out."));
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function requestText(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request({
      method: "GET",
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      headers: {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
      }
    }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { data += chunk; });
      response.on("end", () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(data || `Swimcloud returned ${response.statusCode}`));
          return;
        }
        resolve(data);
      });
    });
    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error("Swimcloud request timed out."));
    });
    req.end();
  });
}

async function fetchUsaSwimmingBestTimes(memberId) {
  try {
    const memberRows = await requestJson(`https://times-api.usaswimming.org/swims/TimesSearch/GetBestTimesForMember/${encodeURIComponent(memberId)}`);
    const mappedRows = normalizeTimeRows(memberRows, "USA Swimming");
    if (mappedRows.length) return mergeFastestRows(mappedRows);
  } catch (error) {}

  const requests = usaSwimmingEvents.map(([distance, strokeAbbreviation]) =>
    requestJson("https://times-api.usaswimming.org/swims/TimesSearch/BestTimes", {
      memberId,
      distance,
      strokeAbbreviation
    }).catch(() => [])
  );
  const results = (await Promise.all(requests)).flat().filter(Boolean);
  const rows = results.map(toLaneLineBestTime);
  return mergeFastestRows(rows);
}

async function fetchUsaSwimmingTimeHistory(memberId, request = requestJson) {
  const errors = [];
  const filterBodies = [
    {
      events: null,
      course: null,
      seasonKey: null,
      startDate: null,
      endDate: null,
      minAge: null,
      maxAge: null,
      timeStandardType: null,
      sortBy: null,
      memberId
    },
    {
      events: null,
      course: "SCY",
      seasonKey: null,
      startDate: null,
      endDate: null,
      minAge: null,
      maxAge: null,
      timeStandardType: null,
      sortBy: null,
      memberId
    },
    {
      events: null,
      course: "LCM",
      seasonKey: null,
      startDate: null,
      endDate: null,
      minAge: null,
      maxAge: null,
      timeStandardType: null,
      sortBy: null,
      memberId
    }
  ];
  for (const body of filterBodies) {
    try {
      const rows = await request("https://times-api.usaswimming.org/swims/TimesSearch/GetAllTimesForFilters", body);
      const mapped = normalizeTimeRows(rows, "USA Swimming");
      if (mapped.length) return mapped;
      errors.push(`empty ${body.course || "all courses"}`);
    } catch (error) {
      if([401,403,429].includes(error.status)||/\b(401|403|429)\b/.test(error.message))throw error;
      errors.push(`${body.course || "all courses"}: ${error.message}`);
    }
  }
  throw new Error(`USA Swimming all-times endpoint did not return history rows. ${errors.join(" | ")}`);
}

function toLaneLineBestTime(row) {
  const [distance, stroke, course] = String(row.eventCode || row.event || "").split(/\s+/);
  const strokeName = { FR: "Free", BK: "Back", BR: "Breast", FL: "Fly", IM: "IM" }[stroke] || stroke;
  return {
    event: `${distance} ${strokeName} ${course}`,
    time: row.swimTime || "",
    meet: row.meetName || "",
    date: row.swimDate || "",
    source: "USA Swimming",
    course: course || ""
  };
}

function normalizeTimeRows(rows, source) {
  return extractRows(rows)
    .map(row => toLaneLineTimeRow(row, source))
    .filter(row => row.event && row.time)
    .sort((a, b) =>
      a.event.localeCompare(b.event) ||
      new Date(a.date || 0) - new Date(b.date || 0) ||
      a.time.localeCompare(b.time)
    );
}

function extractRows(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  const rowKeys = [
    "allTimes",
    "allTimesSwimTimes",
    "bestTimes",
    "bestTimesSwimTimes",
    "swimTimes",
    "times",
    "results",
    "items",
    "data",
    "rows",
    "value"
  ];
  for (const key of rowKeys) {
    if (Array.isArray(value[key])) return value[key];
  }
  for (const nested of Object.values(value)) {
    const rows = extractRows(nested);
    if (rows.length) return rows;
  }
  return [];
}

function mergeFastestRows(rows) {
  const fastest = new Map();
  rows.forEach(row => {
    if (!row.event || !row.time) return;
    const key = normalizeEventKey(row.event);
    const previous = fastest.get(key);
    const previousSeconds = parseRaceTime(previous?.time);
    const rowSeconds = parseRaceTime(row.time);
    if (!previous || !Number.isFinite(previousSeconds) || (Number.isFinite(rowSeconds) && rowSeconds < previousSeconds)) {
      fastest.set(key, row);
    }
  });
  return [...fastest.values()].sort((a, b) =>
    a.event.localeCompare(b.event) ||
    new Date(a.date || 0) - new Date(b.date || 0) ||
    a.time.localeCompare(b.time)
  );
}

function normalizeEventKey(eventName) {
  return String(eventName || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function parseRaceTime(value) {
  const clean = String(value || "").trim().replace(/[a-z]+$/i, "");
  if (!clean) return NaN;
  const parts = clean.split(":").map(Number);
  if (parts.some(part => Number.isNaN(part))) return NaN;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

function toLaneLineTimeRow(row, source) {
  const rawEvent = row.eventCode || row.event || row.eventName || row.eventDescription || row.swimEvent || "";
  const parts = String(rawEvent).trim().split(/\s+/);
  const distance = row.distance || parts[0] || "";
  const strokeCode = row.strokeAbbreviation || row.stroke || parts[1] || "";
  const course = row.course || row.eventCourse || row.poolCourse || parts.find(part => /^(SCY|LCM|SCM)$/i.test(part)) || "";
  const strokeName = {
    FR: "Free", FREE: "Free", FREESTYLE: "Free",
    BK: "Back", BACK: "Back", BACKSTROKE: "Back",
    BR: "Breast", BREAST: "Breast", BREASTSTROKE: "Breast",
    FL: "Fly", FLY: "Fly", BUTTERFLY: "Fly",
    IM: "IM"
  }[String(strokeCode).toUpperCase()] || strokeCode;
  const event = rawEvent && /\b(SCY|LCM|SCM)\b/i.test(rawEvent)
    ? formatEventName(rawEvent)
    : [distance, strokeName, course].filter(Boolean).join(" ");
  return {
    event,
    time: row.swimTime || row.time || row.resultTime || row.finalTime || "",
    meet: row.meetName || row.meet || row.competitionName || "",
    date: row.swimDate || row.date || row.meetDate || row.startDate || "",
    source,
    course: String(course || "").toUpperCase()
  };
}

function formatEventName(eventName) {
  return String(eventName)
    .replace(/\bFR\b/g, "Free")
    .replace(/\bBK\b/g, "Back")
    .replace(/\bBR\b/g, "Breast")
    .replace(/\bFL\b/g, "Fly")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchSwimcloudBestTimes(profile) {
  const swimmerId = normalizeSwimcloudProfile(profile);
  const html = await requestText(`https://www.swimcloud.com/swimmer/${encodeURIComponent(swimmerId)}/times/`);
  return parseSwimcloudTimes(html);
}

function normalizeSwimcloudProfile(profile) {
  const value = String(profile || "").trim();
  const match = value.match(/swimcloud\.com\/swimmer\/(\d+)/i) || value.match(/^(\d+)$/);
  if (!match) throw new Error("Use a Swimcloud swimmer URL or numeric swimmer ID.");
  return match[1];
}

function parseSwimcloudTimes(html) {
  const rows = [];
  const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  rowMatches.forEach(rowHtml => {
    const cells = [...rowHtml.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map(match => cleanHtml(match[1]))
      .filter(Boolean);
    const parsed = parseSwimcloudCells(cells);
    if (parsed) rows.push(parsed);
  });
  const deduped = new Map();
  rows.forEach(row => {
    const key = `${row.event}|${row.time}|${row.date}|${row.meet}`;
    if (!deduped.has(key)) deduped.set(key, row);
  });
  return [...deduped.values()].sort((a, b) =>
    a.event.localeCompare(b.event) ||
    new Date(a.date || 0) - new Date(b.date || 0) ||
    a.time.localeCompare(b.time)
  );
}

function parseSwimcloudCells(cells) {
  const course = cells.find(cell => /^(SCY|LCM|SCM)$/i.test(cell))?.toUpperCase();
  const time = cells.find(cell => /^\d{1,2}:?\d{1,2}\.\d{2}[A-Z]?$/i.test(cell));
  const event = cells.find(cell => /^\d+\s+(Free|Back|Breast|Fly|IM|Freestyle|Backstroke|Breaststroke|Butterfly)/i.test(cell));
  if (!course || !time || !event) return null;
  const eventName = `${event.replace(/\bFreestyle\b/i, "Free").replace(/\bBackstroke\b/i, "Back").replace(/\bBreaststroke\b/i, "Breast").replace(/\bButterfly\b/i, "Fly")} ${course}`;
  const meet = cells.find(cell => cell !== event && cell !== time && cell !== course && /\d{4}|Invite|Open|Champ|Meet|Classic|Regional|Sectional|Cup/i.test(cell)) || "";
  const date = cells.find(cell => /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{1,2}\/\d{1,2}\/\d{2,4})/i.test(cell)) || "";
  return { event: eventName, time, meet, date, source: "Swimcloud", course };
}

function cleanHtml(value) {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function listen(port) {
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && !process.env.PORT) listen(port + 1);
    else throw error;
  });
  server.listen(port, "0.0.0.0", () => {
    console.log(`Lane Line is available at http://localhost:${port}`);
  });
}

module.exports = { server, fetchUsaSwimmingTimeHistory, normalizeTimeRows };
if (require.main === module) listen(preferredPort);
