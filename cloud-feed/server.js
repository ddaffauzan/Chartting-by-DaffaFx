import http from "node:http";
import crypto from "node:crypto";
import { URL } from "node:url";
import WebSocket, { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT || 8080);
const API_KEY = process.env.EXN_API_KEY || "";
const PRIVATE_KEY = process.env.EXN_PRIVATE_KEY || "";
const ACCOUNT_ID = process.env.EXN_ACCOUNT_ID || "";
const DISCOVERY_BASE = (process.env.EXN_DISCOVERY_BASE_URL || "").replace(/\/$/, "");
const INSTRUMENT = process.env.EXN_INSTRUMENT || "XAUUSD";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const EMPTY_BODY_HASH = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";
let accessPoint = "";
let exnessSocket = null;
let reconnectTimer = null;
let lastTick = null;
let feedStatus = "starting";
const browserSockets = new Set();

function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function privateKeyObject() {
  if (!PRIVATE_KEY) throw new Error("EXN_PRIVATE_KEY is not configured");
  if (PRIVATE_KEY.includes("BEGIN")) return crypto.createPrivateKey(PRIVATE_KEY.replace(/\\n/g, "\n"));
  const hex = PRIVATE_KEY.trim().replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{128}$/.test(hex)) throw new Error("EXN_PRIVATE_KEY must be Exness 128-character hex or PKCS8 PEM");
  const seed = Buffer.from(hex.slice(0, 64), "hex");
  const prefix = Buffer.from("302e020100300506032b657004220420", "hex");
  return crypto.createPrivateKey({ key: Buffer.concat([prefix, seed]), format: "der", type: "pkcs8" });
}
const signingKey = () => privateKeyObject();

function signedHeaders(method, path) {
  const timestamp = Date.now();
  const payload = {
    api_key: API_KEY,
    idempotency_key: "",
    timestamp,
    sign_version: 1,
    method,
    path,
    body_hash: EMPTY_BODY_HASH
  };
  const raw = Buffer.from(JSON.stringify(payload));
  const data = b64url(raw);
  const signature = b64url(crypto.sign(null, raw, signingKey()));
  return {
    "EXN-API-KEY": API_KEY,
    "EXN-IDEMPOTENCY-KEY": "",
    "EXN-TIMESTAMP": String(timestamp),
    "EXN-SIGN-VERSION": "1",
    "EXN-DATA": data,
    "EXN-SIGN": signature,
    "Accept": "application/json"
  };
}

async function exnessGet(base, path) {
  const response = await fetch(base + path, { headers: signedHeaders("GET", path), signal: AbortSignal.timeout(15000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body.error_message || body.message || ("Exness HTTP " + response.status);
    throw new Error(message);
  }
  return body;
}

async function resolveAccessPoint() {
  if (!API_KEY || !PRIVATE_KEY || !ACCOUNT_ID || !DISCOVERY_BASE) {
    throw new Error("Set EXN_API_KEY, EXN_PRIVATE_KEY, EXN_ACCOUNT_ID, and EXN_DISCOVERY_BASE_URL");
  }
  const path = "/v1/trading/access-point?account_id=" + encodeURIComponent(ACCOUNT_ID);
  const result = await exnessGet(DISCOVERY_BASE, path);
  const ap = result.access_point || result.data?.access_point;
  if (!ap) throw new Error("Exness discovery response has no access_point");
  accessPoint = String(ap).replace(/\/$/, "");
  return accessPoint;
}

function broadcast(payload) {
  const message = JSON.stringify(payload);
  for (const ws of browserSockets) if (ws.readyState === WebSocket.OPEN) ws.send(message);
}

function connectTicks() {
  if (!accessPoint) return;
  const path = "/v1/server-events/accounts/" + ACCOUNT_ID + "/ws/ticks";
  const headers = signedHeaders("GET", path);
  try {
    exnessSocket = new WebSocket(accessPoint.replace(/^http/i, "ws") + path, { headers, handshakeTimeout: 15000 });
    exnessSocket.on("open", () => {
      feedStatus = "connected";
      exnessSocket.send(JSON.stringify({
        id: "daffafx-xauusd-ticks",
        subscribe: { event: "ticks", instruments: [INSTRUMENT] }
      }));
      broadcast({ type: "status", live: true, provider: "Exness", instrument: INSTRUMENT });
    });
    exnessSocket.on("message", raw => {
      let data;
      try { data = JSON.parse(raw.toString()); } catch { return; }
      lastTick = data;
      broadcast({ type: "tick", provider: "Exness", data, receivedAt: Date.now() });
    });
    exnessSocket.on("close", () => {
      feedStatus = "disconnected";
      broadcast({ type: "status", live: false, provider: "Exness" });
      scheduleReconnect();
    });
    exnessSocket.on("error", err => {
      feedStatus = "error";
      broadcast({ type: "error", message: err.message });
    });
  } catch (err) {
    feedStatus = "error";
    broadcast({ type: "error", message: err.message });
    scheduleReconnect();
  }
}
function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (exnessSocket) { try { exnessSocket.terminate(); } catch {} }
    connectTicks();
  }, 3000);
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, provider: "Exness", status: feedStatus, instrument: INSTRUMENT, hasTick: !!lastTick }));
  }
  if (url.pathname === "/market" && req.method === "GET") {
    try {
      if (!accessPoint) await resolveAccessPoint();
      const tf = String(url.searchParams.get("timeframe") || "M1").toUpperCase();
      const allowed = new Set(["M1","M3","M5","M10","M15","M30","H1","H2","H4","D1","W1","MN"]);
      if (!allowed.has(tf)) throw new Error("Unsupported timeframe");
      const seconds = ({M1:60,M3:180,M5:300,M10:600,M15:900,M30:1800,H1:3600,H2:7200,H4:14400,D1:86400,W1:604800,MN:2592000})[tf];
      const to = new Date();
      const from = new Date(to.getTime() - seconds * 250 * 1000);
      const query = new URLSearchParams({ instrument: INSTRUMENT, timeframe: tf, from: from.toISOString(), to: to.toISOString(), price_type: "both" });
      const path = "/v1/market-data/accounts/" + ACCOUNT_ID + "/candles?" + query.toString();
      const data = await exnessGet(accessPoint, path);
      const raw = data.candles || data.bidAskCandles || data.bidCandles || [];
      const candles = raw.map(c => {
        const p = c.bid || c;
        return { timestamp: Math.floor(new Date(c.time).getTime()), open: Number(p.open), high: Number(p.high), low: Number(p.low), close: Number(p.close), volume: Number(c.volume || 0) };
      }).filter(c => Number.isFinite(c.timestamp) && Number.isFinite(c.close));
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ live: false, historyAvailable: candles.length > 0, provider: "Exness", symbol: INSTRUMENT, timeframe: tf, candles, tick: lastTick }));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ live: false, provider: "Exness", error: err.message }));
    }
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  if (new URL(req.url, "http://localhost").pathname !== "/ws") { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req));
});
wss.on("connection", ws => {
  browserSockets.add(ws);
  ws.send(JSON.stringify({ type: "status", live: feedStatus === "connected", provider: "Exness" }));
  if (lastTick) ws.send(JSON.stringify({ type: "tick", provider: "Exness", data: lastTick, receivedAt: Date.now() }));
  ws.on("close", () => browserSockets.delete(ws));
});

server.listen(PORT, async () => {
  console.log("DaffaFx Exness feed service listening on", PORT);
  try { await resolveAccessPoint(); feedStatus = "connecting"; connectTicks(); }
  catch (err) { feedStatus = "configuration_error"; console.error("Exness setup:", err.message); }
});
