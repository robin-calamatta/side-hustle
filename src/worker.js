import { DurableObject } from "cloudflare:workers";
import { Game } from "./game.js";

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const LETTERS = "BCDFGHJKLMNPRSTVWXZ";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join("");
const directory = (env) => env.DIRECTORY.get(env.DIRECTORY.idFromName("main"));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;

    // The Worker's own address forwards pages to the public one, so links and installs all end up in one place.
    if (env.HOME && url.hostname.endsWith(".workers.dev") && req.method === "GET" && ["/", "/play", "/tv"].includes(path)) return Response.redirect(env.HOME + path + url.search, 302);

    if (path === "/api/rooms" && req.method === "POST") {
      await req.arrayBuffer(); // Finish reading the request, or a proxy in front can drop the connection.
      for (let i = 0; i < 8; i++) {
        const code = newCode(), key = crypto.randomUUID();
        if (await env.ROOM.get(env.ROOM.idFromName(code)).open(code, key)) return json({ code, key });
      }
      return json({ error: "busy" }, 503);
    }
    // "Is anyone I've played with hosting right now?"
    if (path === "/api/live" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const ids = (Array.isArray(b.crew) ? b.crew : []).filter((x) => typeof x === "string").slice(0, 60);
      return json({ rooms: ids.length ? await directory(env).find(ids) : [] });
    }
    const room = path.match(/^\/api\/room\/([A-Z]{4})$/);
    if (room) return json(await env.ROOM.get(env.ROOM.idFromName(room[1])).info());
    const ws = path.match(/^\/ws\/([A-Z]{4})$/);
    if (ws) return env.ROOM.get(env.ROOM.idFromName(ws[1])).fetch(req);

    // The home-screen app starts with your player already filled in (iPhones keep
    // Safari's storage and home-screen apps' storage apart, so the link carries it).
    if (path === "/app.webmanifest") {
      const me = url.searchParams.get("me");
      return new Response(JSON.stringify({
        id: "/", name: "Side Hustle", short_name: "Side Hustle", description: "The party game where everyone is up to something.",
        start_url: me ? "/play?me=" + encodeURIComponent(me.slice(0, 400)) : "/play", scope: "/", display: "standalone", orientation: "portrait", background_color: "#2a1230", theme_color: "#2a1230",
        shortcuts: [{ name: "Host on this screen", url: "/tv" }],
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/mask-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
      }), { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } });
    }
    if (path === "/") { // Link previews need a full address for their picture.
      const r = await env.ASSETS.fetch(req);
      return r.status === 200 ? new HTMLRewriter().on("[data-abs]", { element(e) { e.setAttribute("content", url.origin + e.getAttribute("content")); } }).transform(r) : r;
    }
    return env.ASSETS.fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.socks = new Map(); // socket -> { id: player id, or null for a TV }
    this.last = Date.now(); this.away = new Set(); this.left = new Map(); this.holdUntil = 0;
    ctx.blockConcurrencyWhile(async () => {
      this.meta = await ctx.storage.get("meta");
      const saved = await ctx.storage.get("state");
      if (this.meta) {
        this.game = new Game(this.meta.code, saved);
        // Whoever was here when the server restarted: hold the game for them.
        for (const p of this.game.S.players) { if (p.conn && !p.bot) this.away.add(p.id); p.conn = false; }
        if (!this.playing()) this.away.clear();
      }
    });
  }

  async open(code, key) {
    if (this.meta && Date.now() - this.meta.at < 12 * 3600e3) return false;
    this.meta = { code, key, at: Date.now() };
    this.game = new Game(code);
    await this.ctx.storage.put("meta", this.meta); await this.save(true);
    await this.ctx.storage.setAlarm(Date.now() + 24 * 3600e3);
    return true;
  }
  async alarm() { // Tidy up old rooms.
    if (this.socks.size) return this.ctx.storage.setAlarm(Date.now() + 6 * 3600e3);
    await this.ctx.storage.deleteAll(); this.meta = null; this.game = null;
  }
  playing() { return !!this.game && !["lobby", "final"].includes(this.game.S.phase); }
  info() { return this.game ? { ok: true, seats: this.game.S.players.filter((p) => !p.bot).length, players: this.game.here().length, phase: this.game.S.phase } : { ok: false }; }

  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return json({ error: "expected websocket" }, 426);
    const url = new URL(req.url), [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const refuse = (why) => { server.send(JSON.stringify({ error: why })); server.close(4000, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!this.game) return refuse("noroom");
    const tv = url.searchParams.get("role") === "tv";
    if (tv && url.searchParams.get("key") !== this.meta.key) return refuse("noroom");
    this.socks.set(server, { id: null, tv, seen: Date.now() });

    server.addEventListener("message", (e) => { try { this.message(server, JSON.parse(e.data)); } catch (err) { console.error(err); } });
    const gone = () => this.gone(server);
    server.addEventListener("close", gone); server.addEventListener("error", gone);
    if (tv) { this.push(server); this.run(); }
    return new Response(null, { status: 101, webSocket: client });
  }

  message(ws, m) {
    const s = this.socks.get(ws), G = this.game; if (!s || !G || !m) return;
    s.seen = Date.now();
    if (m.t === "ping") return ws.send('{"pong":1}');
    if (s.tv) { if (m.t === "seen" && Array.isArray(m.ids)) { for (const i of m.ids.slice(-300)) if (typeof i === "string" && !G.S.used.includes(i)) G.S.used.push(i); } return; }
    if (m.t === "join") {
      if (typeof m.token !== "string" || m.token.length < 8) return;
      const av = (Array.isArray(m.av) ? m.av : []).slice(0, 5).map((n) => (n | 0) & 63);
      const p = G.join({ token: m.token, id: typeof m.id === "string" && /^p[a-z0-9]{6,20}$/.test(m.id) ? m.id : null, name: m.name, av });
      if (!p) { ws.send('{"error":"full"}'); return ws.close(4001, "full"); }
      s.id = p.id; this.left.delete(p.id); this.away.delete(p.id); if (this.away.size && !this.holdUntil) this.holdUntil = Date.now() + 20000;
      this.changed(); this.list(); this.run(); return;
    }
    if (s.id && m.t === "me" && Array.isArray(m.av)) m.av = m.av.slice(0, 5).map((n) => (n | 0) & 63);
    if (s.id && m.t === "pause" && this.away.size) { const v = G.vip(); if (v && v.id === s.id) { this.away.clear(); this.holdUntil = 0; this.changed(); } return; }
    if (s.id && G.act(s.id, m)) {
      if (m.t === "kick") for (const [w, o] of this.socks) if (o.id === m.of) { w.send('{"error":"kicked"}'); o.id = null; w.close(4002, "kicked"); }
      this.changed(); this.run();
    }
  }
  gone(ws) {
    const s = this.socks.get(ws); if (!s) return; this.socks.delete(ws);
    if (s.id && ![...this.socks.values()].some((o) => o.id === s.id)) {
      this.game.leave(s.id); this.left.set(s.id, Date.now()); this.list();
      // Everyone dropped at once (Wi-Fi, usually): wait for them all to come back.
      if (this.playing() && ![...this.socks.values()].some((o) => o.id)) { for (const [id, t] of this.left) if (Date.now() - t < 30000) this.away.add(id); this.holdUntil = 0; }
    }
    this.changed();
  }

  // The clock only runs while a phone is connected, so an abandoned room costs nothing.
  run() {
    if (this.timer) return; this.last = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now(), dt = Math.min(1500, now - this.last); this.last = now;
      // Phones check in every few seconds. Silence means lost Wi-Fi, which never says goodbye.
      for (const [w, s] of this.socks) if (now - s.seen > 15000) { this.gone(w); try { w.close(4003, "silent"); } catch { /* already gone */ } }
      const ph = this.game && this.game.S.phase;
      if (![...this.socks.values()].some((s) => s.id) || !ph || ph === "lobby" || ph === "final") { clearInterval(this.timer); this.timer = null; return; }
      if (this.away.size) { if (now < this.holdUntil) return; this.away.clear(); this.holdUntil = 0; this.changed(); return; }
      try { if (this.game.tick(dt)) this.changed(); else if (now - (this.savedAt || 0) > 5000) this.save(true); }
      catch (err) { console.error("turn failed", err); this.game.recover(); this.changed(); }
    }, 250);
  }
  push(ws) { const s = this.socks.get(ws); if (!s || (!s.tv && !s.id)) return; 
    let v; try { v = this.game.view(s.id); } catch (err) { console.error("view failed", err); return; }
    if (this.away.size && this.playing()) { v.paused = true; v.hold = [...this.away].map((id) => this.game.name(id)); }
    try { ws.send(JSON.stringify(v)); } catch { /* its close event tidies up */ } }
  changed() { for (const ws of this.socks.keys()) this.push(ws); this.save(); }
  async save(force) { const S = this.game.S; if (!force && this.savedN === S.n && Date.now() - (this.savedAt || 0) < 1500) return; this.savedN = S.n; this.savedAt = Date.now(); await this.ctx.storage.put("state", S); }
  list() {
    const G = this.game, v = G.vip(), on = G.S.players.filter((p) => p.conn && !p.bot);
    this.ctx.waitUntil(directory(this.env).set(G.S.code, on.length ? { ids: on.map((p) => p.id), host: v ? v.name : "", n: on.length } : null));
  }
}

// Remembers which rooms are open, so phones can offer a one-tap join.
export class Directory extends DurableObject {
  async set(code, r) { if (r) await this.ctx.storage.put("r:" + code, { ...r, at: Date.now() }); else await this.ctx.storage.delete("r:" + code); }
  async find(ids) {
    const out = [], old = [], want = new Set(ids);
    for (const [k, r] of await this.ctx.storage.list({ prefix: "r:" })) {
      if (Date.now() - r.at > 6 * 3600e3) { old.push(k); continue; }
      const known = r.ids.filter((i) => want.has(i)).length;
      if (known) out.push({ code: k.slice(2), host: r.host, n: r.n, known });
    }
    if (old.length) await this.ctx.storage.delete(old.slice(0, 100));
    return out.slice(0, 5);
  }
}
