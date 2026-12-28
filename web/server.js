'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');

const PORT = Number(process.env.PORT || 4170);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 4443);
const ROOT = __dirname;
const DATA_DIR = process.env.CK_DATA_DIR || path.join(ROOT, 'data');
const SSL_DIR = path.join(DATA_DIR, 'ssl');
const STATE_FILE = path.join(DATA_DIR, 'shared-state.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2'
};

function detectFfmpeg() {
  try {
    const out = execFileSync('which', ['ffmpeg'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return out || null;
  } catch {
    return null;
  }
}

const FFMPEG_PATH = detectFfmpeg();

/** @type {Set<http.ServerResponse>} */
const sseClients = new Set();
/** @type {Map<number, { cam: number, label: string, peerId: string, simulated: boolean, lastSeen: number }>} */
const activeCameras = new Map();

let rtmpState = {
  proc: null,
  active: false,
  destinations: [],
  startedAt: null,
  bytes: 0,
  lastError: ''
};

let sharedState = loadSharedState();

function loadSharedState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (err) {
    console.warn('Could not read shared state file:', err.message);
  }
  return { updatedAt: Date.now(), version: 0 };
}

function saveSharedState(next) {
  sharedState = next;
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(sharedState, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist shared state:', err.message);
  }
}

function broadcast(eventName, payload) {
  const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(chunk);
    } catch {
      sseClients.delete(res);
    }
  }
}

function getCameraList() {
  const now = Date.now();
  for (const [cam, info] of activeCameras.entries()) {
    if (now - info.lastSeen > 12000) activeCameras.delete(cam);
  }
  return Array.from(activeCameras.values()).sort((a, b) => a.cam - b.cam);
}

setInterval(() => {
  const before = activeCameras.size;
  const list = getCameraList();
  if (list.length !== before) broadcast('cameras', { cameras: list });
}, 5000);

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const info of nets[name] || []) {
      if (info.family === 'IPv4' && !info.internal) ips.push(info.address);
    }
  }
  return ips;
}

function getHttpsCreds() {
  const keyPath = path.join(SSL_DIR, 'key.pem');
  const certPath = path.join(SSL_DIR, 'cert.pem');
  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
  }
  return null;
}

const httpsCreds = getHttpsCreds();

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function getRtmpPublicStatus() {
  return {
    ffmpegAvailable: Boolean(FFMPEG_PATH),
    active: rtmpState.active,
    destinations: rtmpState.destinations,
    startedAt: rtmpState.startedAt,
    bytes: rtmpState.bytes,
    lastError: rtmpState.lastError
  };
}

function stopRtmp() {
  if (rtmpState.proc) {
    try {
      rtmpState.proc.stdin.end();
      rtmpState.proc.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  rtmpState.proc = null;
  rtmpState.active = false;
  rtmpState.startedAt = null;
  rtmpState.destinations = [];
  broadcast('rtmp', getRtmpPublicStatus());
}

function isValidRtmpUrl(url) {
  return typeof url === 'string' && /^(rtmps?:\/\/)[a-zA-Z0-9._-]+(:[0-9]+)?\/.+/.test(url.trim());
}

function buildObsSceneCollection(baseOrigin, sport = 'football') {
  const mkBrowser = (name, url, width, height) => ({
    name,
    id: 'browser_source',
    versioned_id: 'browser_source',
    settings: {
      url,
      width,
      height,
      fps: 30,
      shutdown: false,
      restart_when_active: false,
      css: 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }'
    },
    enabled: true,
    sync: 0,
    volume: 1.0
  });

  const makeSceneItem = (sourceName, id, w, h) => ({
    name: sourceName,
    id,
    pos: { x: 0.0, y: 0.0 },
    scale: { x: 1.0, y: 1.0 },
    bounds: { x: w, y: h },
    bounds_type: 2,
    bounds_align: 0,
    visible: true,
    locked: false
  });

  return {
    name: 'Coloman Khabar Sandwip — Live Studio',
    current_scene: '01 - Sports Live (16:9)',
    current_program_scene: '01 - Sports Live (16:9)',
    sources: [
      mkBrowser('CK Sports Overlay (16:9)', `${baseOrigin}/?mode=overlay&sport=${sport}&transparent=1`, 1280, 720),
      mkBrowser('CK Full Program Feed (Cam+Score)', `${baseOrigin}/?mode=program&sport=${sport}`, 1280, 720),
      mkBrowser('CK News Live Lower-Third', `${baseOrigin}/?mode=overlay&sport=news&transparent=1`, 1280, 720),
      {
        name: '01 - Sports Live (16:9)',
        id: 'scene',
        settings: {
          custom_size: false,
          id_counter: 3,
          items: [
            makeSceneItem('CK Sports Overlay (16:9)', 1, 1280, 720)
          ]
        }
      },
      {
        name: '02 - Full Program (Multi-Cam + Score)',
        id: 'scene',
        settings: {
          custom_size: false,
          id_counter: 2,
          items: [
            makeSceneItem('CK Full Program Feed (Cam+Score)', 1, 1280, 720)
          ]
        }
      },
      {
        name: '03 - News Live Broadcast',
        id: 'scene',
        settings: {
          custom_size: false,
          id_counter: 2,
          items: [
            makeSceneItem('CK News Live Lower-Third', 1, 1280, 720)
          ]
        }
      }
    ],
    scene_order: [
      { name: '01 - Sports Live (16:9)' },
      { name: '02 - Full Program (Multi-Cam + Score)' },
      { name: '03 - News Live Broadcast' }
    ]
  };
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const ips = getLanIps();

  if (pathname === '/api/info') {
    return sendJson(res, 200, {
      ok: true,
      port: PORT,
      httpsPort: httpsCreds ? HTTPS_PORT : null,
      lanUrls: ips.map((ip) => `http://${ip}:${PORT}`),
      httpsLanUrls: httpsCreds ? ips.map((ip) => `https://${ip}:${HTTPS_PORT}`) : [],
      clients: sseClients.size,
      version: sharedState.version || 0,
      cameras: getCameraList(),
      rtmp: getRtmpPublicStatus()
    });
  }

  if (pathname === '/api/obs-scene') {
    const sport = url.searchParams.get('sport') || 'football';
    const baseOrigin = `http://localhost:${PORT}`;
    const json = buildObsSceneCollection(baseOrigin, sport);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ColomanKhabar-OBS-Scenes.json"'
    });
    return res.end(JSON.stringify(json, null, 2));
  }

  if (pathname === '/api/rtmp/status') {
    return sendJson(res, 200, { ok: true, ...getRtmpPublicStatus() });
  }

  if (pathname === '/api/rtmp/start' && req.method === 'POST') {
    if (!FFMPEG_PATH) {
      return sendJson(res, 503, {
        ok: false,
        ffmpegAvailable: false,
        error: 'এই কম্পিউটারে ffmpeg ইনস্টল নেই। সরাসরি ব্রাউজার থেকে Facebook/YouTube লাইভ পাঠাতে ffmpeg ইনস্টল করুন, অথবা OBS Studio দিয়ে লাইভ করুন।'
      });
    }
    try {
      const body = await readJsonBody(req);
      const targets = [];
      if (body.fbStreamKey?.trim()) {
        const u = `rtmps://live-api-s.facebook.com:443/rtmp/${body.fbStreamKey.trim()}`;
        if (isValidRtmpUrl(u)) targets.push({ name: 'Facebook Live', url: u });
      }
      if (body.ytStreamKey?.trim()) {
        const u = `rtmp://a.rtmp.youtube.com/live2/${body.ytStreamKey.trim()}`;
        if (isValidRtmpUrl(u)) targets.push({ name: 'YouTube Live', url: u });
      }
      if (body.customRtmpUrl?.trim()) {
        const u = body.customRtmpUrl.trim();
        if (isValidRtmpUrl(u)) targets.push({ name: 'Custom RTMP', url: u });
      }
      if (!targets.length) {
        return sendJson(res, 400, { ok: false, error: 'অন্তত একটি সঠিক Stream Key দিন (Facebook / YouTube / RTMP)।' });
      }

      stopRtmp();
      const args = [
        '-loglevel', 'warning',
        '-i', 'pipe:0',
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-tune', 'zerolatency',
        '-b:v', '3000k',
        '-maxrate', '3200k',
        '-bufsize', '6000k',
        '-pix_fmt', 'yuv420p',
        '-g', '60',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100'
      ];
      if (targets.length === 1) {
        args.push('-f', 'flv', targets[0].url);
      } else {
        const teeOut = targets.map((t) => `[f=flv:onfail=ignore]${t.url}`).join('|');
        args.push('-f', 'tee', '-map', '0:v?', '-map', '0:a?', teeOut);
      }

      const proc = spawn(FFMPEG_PATH, args, { stdio: ['pipe', 'ignore', 'pipe'] });
      rtmpState = {
        proc,
        active: true,
        destinations: targets.map((t) => t.name),
        startedAt: Date.now(),
        bytes: 0,
        lastError: ''
      };
      proc.stderr.on('data', (d) => {
        rtmpState.lastError = d.toString().slice(-300);
      });
      proc.on('close', () => {
        rtmpState.active = false;
        rtmpState.proc = null;
        broadcast('rtmp', getRtmpPublicStatus());
      });
      broadcast('rtmp', getRtmpPublicStatus());
      return sendJson(res, 200, { ok: true, ...getRtmpPublicStatus() });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/rtmp/chunk' && req.method === 'POST') {
    if (!rtmpState.active || !rtmpState.proc) {
      return sendJson(res, 409, { ok: false, error: 'RTMP stream not active' });
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const buf = Buffer.concat(chunks);
      if (rtmpState.proc && rtmpState.proc.stdin.writable) {
        rtmpState.proc.stdin.write(buf);
        rtmpState.bytes += buf.length;
      }
      sendJson(res, 200, { ok: true, bytes: rtmpState.bytes });
    });
    return;
  }

  if (pathname === '/api/rtmp/stop' && req.method === 'POST') {
    stopRtmp();
    return sendJson(res, 200, { ok: true, ...getRtmpPublicStatus() });
  }

  if (pathname === '/api/cameras' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, cameras: getCameraList() });
  }

  if (pathname === '/api/camera-heartbeat' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const cam = Number(body.cam);
      if (cam >= 1 && cam <= 8) {
        if (body.offline) activeCameras.delete(cam);
        else {
          activeCameras.set(cam, {
            cam,
            label: String(body.label || `ক্যাম ${cam}`),
            peerId: String(body.peerId || ''),
            simulated: Boolean(body.simulated),
            lastSeen: Date.now()
          });
        }
        broadcast('cameras', { cameras: getCameraList() });
      }
      return sendJson(res, 200, { ok: true, cameras: getCameraList() });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/rtc-signal' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      broadcast('rtc-signal', body);
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, clients: sseClients.size + 1, version: sharedState.version || 0, cameras: getCameraList(), rtmp: getRtmpPublicStatus() })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { clearInterval(keepAlive); sseClients.delete(res); }
    }, 20000);
    req.on('close', () => { clearInterval(keepAlive); sseClients.delete(res); });
    return;
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, state: sharedState });
  }

  if (pathname === '/api/state' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const next = { ...sharedState, ...body, updatedAt: Date.now(), version: (sharedState.version || 0) + 1 };
      saveSharedState(next);
      broadcast('state', { state: next, senderId: body.senderId || null });
      return sendJson(res, 200, { ok: true, version: next.version });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/event' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      broadcast('overlay-event', body);
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  // Static files
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(ROOT, safePath));
  if (!resolved.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(resolved, (err, stat) => {
    if (!err && stat.isFile()) {
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600'
      });
      return fs.createReadStream(resolved).pipe(res);
    }
    fs.readFile(path.join(ROOT, 'index.html'), (readErr, html) => {
      if (readErr) { res.writeHead(500); return res.end('Server error'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(html);
    });
  });
}

http.createServer(handleRequest).listen(PORT, '0.0.0.0', () => {
  const ips = getLanIps();
  console.log(`\n  চলমান খবর সন্দ্বীপ — Pro Broadcast Studio`);
  console.log(`  HTTP (PC / OBS)  : http://localhost:${PORT}`);
  if (ips.length) console.log(`  HTTP (Wi-Fi)     : http://${ips[0]}:${PORT}`);
});

if (httpsCreds) {
  https.createServer(httpsCreds, handleRequest).listen(HTTPS_PORT, '0.0.0.0', () => {
    const ips = getLanIps();
    console.log(`  HTTPS (Phone Cam): https://${ips[0] || 'localhost'}:${HTTPS_PORT}  (মোবাইল ক্যামেরা ও QR এর জন্য)`);
    console.log(`  ffmpeg RTMP      : ${FFMPEG_PATH ? FFMPEG_PATH : 'Not installed (OBS Studio ready!)'}\n`);
  });
} else {
  console.log(`  ffmpeg RTMP      : ${FFMPEG_PATH ? FFMPEG_PATH : 'Not installed (OBS Studio ready!)'}\n`);
}
