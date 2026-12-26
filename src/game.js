// Pure game rules. No networking in here: the server calls join/act/tick and sends out view().
import { VER } from "../public/js/ver.js";
import * as C from "./content.js";
import { KINDS, CONS, EASY, TIP, SPOKEN_TIP, WHY, makeAuto, makeSpoken } from "./hustles.js";

export const MAX_PLAYERS = 10, MIN_PLAYERS = 3;
const BLACKOUT = 8000;
const TIME = { round: 11000, gut: 20000, deal: 16000, bust: 11500, reveal: 7500, own: 14000, claims: 16000, scores: 7500, finIntro: 9000, finAsk: 24000, finReveal: 8500 };
const PLANS = { quick: [1, 1, 2, 2, 3], standard: [1, 1, 1, 2, 2, 2, 3, 3], epic: [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3] };
// The practice round: everyone does each step, so nobody has to remember a wall of rules.
export const LESSON = { steps: ["goal", "pick", "note", "switch", "bust", "score"], ms: [40000, 30000, 35000, 45000, 50000, 40000], q: "Is cereal soup?", opts: ["Yes, obviously", "No. Get out."], note: "Get someone to change their answer.", guess: ["Make the vote end in a tie", "Get someone to say “gravy”", "Get someone to stand up"], right: 1 };
const POPULAR = ["who", "tot", "verdict", "draft", "price"];
const BANK = { who: C.WHO, tot: C.TOT, verdict: C.VERDICT, draft: C.DRAFT, price: C.PRICE, fact: C.FACT };

const pick = (l) => l[Math.floor(Math.random() * l.length)];
const shuffle = (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const freshStats = () => ({ swaps: 0, top: 0, alone: 0, busts: 0, good: 0, bad: 0, accused: 0, pulled: 0, failed: 0, dark: 0, same: {} });
const BOTS = ["Beep", "Toastbot", "Clank", "Gizmo", "Sir Wattson", "Bolt", "Dialup", "Fax"];

export class Game {
  constructor(code, saved) {
    this.S = saved || {
      ver: VER,      code, phase: "lobby", left: 0, total: 0, paused: false, players: [], turn: -1, plan: [], cur: null, used: [], sealed: [], fin: null, learn: null, n: 0, lastShows: [], twists: [], ending: null,
      cfg: { teach: true, len: "standard", holiday: false, spoken: true, argue: 60 },
    };
    if (saved && saved.ver !== VER) this.upgrade();
  }
  // The game was updated while people were playing: keep the scores and replay the current turn.
  upgrade() {
    const S = this.S, ph = S.phase; S.ver = VER; if (S.cfg.teach === undefined) S.cfg.teach = false; S.learn = S.learn || null;
    if (ph === "lobby" || ph === "final") return;
    if (ph === "cons") return this.final();
    const x = { name: (id) => this.name(id) }, same = (c) => { try { return CONS[c.i].t(c.a, x) === c.text; } catch { return false; } };
    for (const p of S.players) if (p.con && !same(p.con)) { p.con = null; if (S.turn < S.plan.length) this.giveCon(p); }
    if (ph.startsWith("fin") && S.sealed.length) return this.askSeal(S.fin ? S.fin.i : 0);
    S.sealed = S.sealed.filter((s) => s.turn <= S.turn);
    if (S.turn < 0 || ph === "learn" || ph === "intro") return S.cfg.teach ? this.lesson(0) : this.nextTurn();
    if (ph === "round" || ph === "scores") { if (ph === "round") S.turn--; return this.nextTurn(); }
    if (S.cur) for (const p of S.players) if (S.cur.start && S.cur.start[p.id] !== undefined) p.score = S.cur.start[p.id];
    if (S.cur && S.cur.twist) S.twists.unshift(S.cur.twist);
    this.ask();
  }
  // Something broke mid-turn. Never leave a room frozen: move on.
  recover() { try { this.S.cur = null; this.nextTurn(); } catch (e) { console.error(e); this.S.cur = null; this.S.fin = null; this.go("lobby", 0); } }

  // ---- people ----
  by(id) { return this.S.players.find((p) => p.id === id); }
  name(id) { const p = this.by(id); return p ? p.name : "someone"; }
  here() { return this.S.players.filter((p) => p.conn || p.bot); }
  vip() { return this.S.players.find((p) => p.conn && !p.bot) || null; }
  act_() { return this.S.cur ? this.S.cur.act.filter((id) => this.by(id)) : []; }

  join({ token, id, name, av }) {
    const S = this.S;
    let p = S.players.find((x) => x.token === token);
    name = String(name || "").replace(/[<>&"]/g, "").trim().slice(0, 12) || "Mystery";
    if (p) { p.conn = true; if (S.phase === "lobby") { p.name = this.unique(name, p); p.av = av; } return p; }
    if (S.players.length >= MAX_PLAYERS) { let b = S.phase === "lobby" && S.players.findIndex((x) => !x.conn && !x.bot); if (b === -1) b = S.players.findIndex((x) => x.bot); if (b === false || b < 0) return null; S.players.splice(b, 1); }
    if (!id || this.by(id)) id = "p" + Math.random().toString(36).slice(2, 10);
    p = { id, token, name: this.unique(name), av, score: 0, conn: true, bot: false, st: freshStats(), con: null };
    S.players.push(p);
    if (S.turn > 0 && S.phase !== "lobby" && S.phase !== "final") this.giveCon(p);
    return p;
  }
  unique(name, self) { let n = name, i = 2; while (this.S.players.some((p) => p !== self && p.name.toLowerCase() === n.toLowerCase())) n = name.slice(0, 10) + " " + i++; return n; }
  leave(id) { const p = this.by(id); if (!p) return; p.conn = false; } // Their seat, name and score stay put.

  // ---- flow ----
  go(phase, ms) { const S = this.S; S.phase = phase; S.left = S.total = ms === undefined ? TIME[phase] || 0 : ms; S.n++; S.early = false; }

  start() {
    const S = this.S;
    if (this.here().length < MIN_PLAYERS) return;
    S.plan = PLANS[S.cfg.len]; S.turn = -1; S.sealed = []; S.fin = null; S.cur = null; S.ending = null; S.twists = shuffle(["mole", "paranoia"]); S.twists.unshift("mark");
    S.players = S.players.filter((p) => p.conn || p.bot);
    for (const p of S.players) { p.score = 0; p.st = freshStats(); p.con = null; }
    if (S.cfg.teach) this.lesson(0); else this.nextTurn();
  }
  lesson(i) {
    const S = this.S;
    if (i >= LESSON.steps.length) { S.learn = null; S.cfg.teach = false; return this.nextTurn(); }
    S.learn = { i, done: {}, pick: i ? S.learn.pick : {} };
    this.go("learn", LESSON.ms[i]);
  }
  giveCon(p) {
    const others = this.here().filter((o) => o !== p).map((o) => o.id);
    const taken = this.S.players.map((o) => o.con && o.con.i);
    const free = CONS.map((_, i) => i).filter((i) => !taken.includes(i));
    for (let n = 0; n < 60; n++) {
    const i = pick(free.length && n < 40 ? free : CONS.map((_, i) => i));
    const x = { turns: this.S.plan.length, others, pick, name: (id) => this.name(id) };
    const a = CONS[i].make(x);
    if (CONS[i].now && !CONS[i].ok(p, a)) continue; // Already impossible.
    p.con = { i, a, text: CONS[i].t(a, x), pts: CONS[i].pts }; return;
    }
  }

  nextTurn() {
    const S = this.S;
    S.turn++;
    if (S.turn >= S.plan.length) return S.sealed.length ? this.go("finIntro") : this.cons();
    if (S.turn === 0 || S.plan[S.turn] !== S.plan[S.turn - 1]) return this.go("round");
    this.ask();
  }

  draw(show) {
    const S = this.S, bank = BANK[show];
    const text = (e) => (typeof e === "string" ? e : e[0]);
    let ids = bank.map((e, i) => i).filter((i) => S.cfg.holiday || text(bank[i])[0] !== "*");
    let free = ids.filter((i) => !S.used.includes(show + i));
    if (!free.length) { S.used = S.used.filter((u) => !u.startsWith(show)); free = ids; }
    // With the holiday pack on, roughly half the prompts are festive.
    const fest = free.filter((i) => text(bank[i])[0] === "*");
    const i = pick(S.cfg.holiday && fest.length && Math.random() < 0.5 ? fest : free);
    S.used.push(show + i);
    const e = bank[i];
    return [show + i, typeof e === "string" ? e.replace(/^\*/, "") : [e[0].replace(/^\*/, ""), ...e.slice(1)]];
  }

  ask() {
    const S = this.S, round = S.plan[S.turn], act = this.here().map((p) => p.id);
    let shows = S.turn === 0 ? ["who", "tot", "verdict"] : round === 3 ? POPULAR : Object.keys(BANK);
    const left = shows.filter((s) => !S.lastShows.includes(s));
    const show = pick(left.length ? left : shows);
    S.lastShows = [show, ...S.lastShows].slice(0, 4);
    const [qid, e] = this.draw(show);
    const c = S.cur = { round, twist: round === 3 ? S.twists.shift() || "paranoia" : null, show, qid, title: null, opts: [], ans: null, why: null, act, first: {}, pick: {}, hist: [], h: {}, busts: [], bust: null, votes: {}, guess: {}, gains: {}, res: null, sealed: null, start: {}, expose: null, seen: {}, own: {} };
    if (show === "who") { c.q = e; c.opts = shuffle(act).slice(0, 6).map((id) => this.name(id)); }
    else if (show === "tot") { c.q = e[0]; c.opts = [e[1], e[2]]; }
    else if (show === "verdict") { c.title = e[0]; c.q = e[1]; c.opts = ["Totally fine", "They're in the wrong", "Wrong, but I'd do it too"]; }
    else if (show === "draft") { c.q = e[0]; c.opts = e.slice(1); }
    else if (show === "price") { c.q = "How much would we have to pay you to " + e[0].toLowerCase() + e.slice(1).replace(/\.$/, "") + "?"; c.opts = C.PRICE_OPTS; }
    else { c.q = e[0]; c.opts = ["True", "False"]; c.ans = e[1] ? 0 : 1; c.why = e[2]; }
    for (const p of S.players) c.start[p.id] = p.score;
    this.go("gut");
  }

  // Everything a hustle needs to know about the turn, from one player's side.
  x(me) {
    const c = this.S.cur, act = this.act_();
    const count = (i) => act.filter((p) => c.pick[p] === i).length;
    return {
      me, others: act.filter((p) => p !== me), n: act.length, opts: c.opts, show: c.show, hist: c.hist, busts: c.busts, pick, count,
      name: (id) => this.name(id), fin: (p) => c.pick[p], swaps: (p) => c.hist.filter((h) => h[0] === p).length,
      tops: () => { const n = c.opts.map((_, i) => count(i)), m = Math.max(...n); return n.map((v, i) => (v === m ? i : -1)).filter((i) => i >= 0); },
    };
  }

  deal() {
    const S = this.S, c = S.cur, act = this.act_();
    for (const id of act) if (c.pick[id] === undefined) c.pick[id] = c.first[id] = Math.floor(Math.random() * c.opts.length);
    const humans = (me) => act.filter((id) => id !== me && !this.by(id).bot && this.by(id).conn);
    const make = (id, forceAuto) => { const x = this.x(id); return !forceAuto && S.cfg.spoken && !this.by(id).bot && Math.random() < 0.42 ? makeSpoken(x, humans(id)) : makeAuto(x, false, S.turn === 0 ? EASY : null); };

    if (c.twist === "mark") {
      const m = pick(act.filter((id) => !this.by(id).bot).length ? act.filter((id) => !this.by(id).bot) : act); c.who = m;
      for (const id of act) c.h[id] = id === m ? { k: "mark", pts: 700, tip: "Go where the crowd is. Watch the last 8 seconds.", text: "Someone's after you. Finish on the most popular answer to survive." } : { k: "hunt", pts: 250, tip: "Get the crowd to go somewhere they aren't.", text: `Make sure ${this.name(m)} does NOT finish on the most popular answer. Don't let them notice.` };
    } else if (c.twist === "mole") {
      const m = pick(act), O = pick(c.opts.map((_, i) => i)); c.who = m; c.O = O;
      for (const id of act) c.h[id] = id === m ? { k: "mole", pts: 700, tip: "A tie counts as stopping it.", text: `You're the double agent. Everyone else wants “${c.opts[O]}” to be the most popular answer. Quietly stop it.` } : { k: "crew", pts: 250, tip: "Pick it, and talk others into it.", text: `Make “${c.opts[O]}” the most popular answer. Careful: one person is working against you.` };
    } else if (c.twist === "paranoia") {
      for (const id of act) c.h[id] = { k: "para", pts: 300, tip: "Stay on your answer until time runs out.", text: "You're the ONLY one without a normal mission. Everyone else's is about you. Do not change your answer, whatever they say." };
    } else {
      if (c.round === 2) {
        const order = shuffle(act), pairs = act.length >= 6 ? 2 : 1;
        for (let i = 0; i < pairs; i++) {
          const [a, b] = [order[i * 2], order[i * 2 + 1]];
          if (!b) break;
          const x = this.x(a); x.others = x.others.filter((o) => o !== b);
          if (!x.others.length) break;
          const h = makeAuto(x, true);
          if (!KINDS[h.k].pair) continue;
          c.h[a] = { ...h, mate: b }; c.h[b] = { ...h, mate: a };
        }
      }
      for (const id of act) if (!c.h[id]) c.h[id] = make(id);
    }
    // Four possibilities per person for BUSTED: the truth and three decoys.
    for (const id of act) {
      const h = c.h[id], out = c.twist ? [] : [h.text], kinds = c.twist ? [] : [h.k];
      for (let i = 0; out.length < 4 && i < 80; i++) { const d = make(id); if (out.includes(d.text) || (kinds.includes(d.k) && i < 40)) continue; out.push(d.text); kinds.push(d.k); }
      h.opts = shuffle(out); h.right = c.twist ? -1 : h.opts.indexOf(h.text);
    }
    this.go("deal");
  }

  lockIn() {
    const S = this.S, c = S.cur, act = this.act_(), X = this.x(null), tops = X.tops();
    let win;
    if (c.show === "fact") win = [c.ans];
    else if (c.show === "lone") { const n = c.opts.map((_, i) => X.count(i)), m = Math.min(...n.filter((v) => v > 0)); win = n.map((v, i) => (v === m ? i : -1)).filter((i) => i >= 0); }
    else win = tops.length === 1 ? tops : [];
    const pts = c.show === "fact" || c.show === "lone" ? 150 : 100;
    c.res = { win, tie: !win.length, pts };
    for (const id of act) {
      const p = this.by(id), f = c.pick[id];
      if (win.includes(f)) this.gain(id, pts);
      p.st.swaps += X.swaps(id);
      if (tops.includes(f)) p.st.top++;
      if (X.count(f) === 1) p.st.alone++;
      if (c.hist.some((h) => h[0] === id && h[3])) p.st.dark++;
      for (const o of act) if (o !== id && c.pick[o] === f) p.st.same[o] = (p.st.same[o] || 0) + 1;
    }
    this.go("reveal");
  }
  gain(id, n) { const g = this.S.cur.gains; g[id] = (g[id] || 0) + n; }

  // People with an out-loud mission who haven't said whether they did it.
  unsure() { const c = this.S.cur; return this.act_().filter((id) => { const h = c.h[id], p = this.by(id); return h && h.spoken && !h.claimed && !h.busted && p.conn && !p.bot && c.own[id] === undefined; }); }
  claimants() { const c = this.S.cur; return this.act_().filter((id) => c.h[id] && c.h[id].spoken && c.h[id].claimed && !c.h[id].busted); }

  exposeAll() {
    const S = this.S, c = S.cur, act = this.act_(), list = [];
    const tops = this.x(null).tops(), solo = tops.length === 1 ? tops[0] : -1;
    for (const id of act) {
      const h = c.h[id]; if (!h) continue;
      let ok;
      if (h.busted) ok = false;
      else if (h.k === "mark") ok = tops.includes(c.pick[id]);
      else if (h.k === "hunt") ok = !tops.includes(c.pick[c.who]);
      else if (h.k === "mole") ok = solo !== c.O;
      else if (h.k === "crew") ok = solo === c.O;
      else if (h.k === "para") ok = !c.hist.some((s) => s[0] === id);
      else if (h.spoken) { const v = Object.entries(c.votes).filter(([who, m]) => who !== id && m[id] !== undefined).map(([, m]) => m[id]); ok = !!h.claimed && v.filter((a) => a).length >= v.filter((a) => !a).length; }
      else ok = KINDS[h.k].ok(h.a, this.x(id));
      h.ok = ok;
    }
    // One ordinary hustle per turn can be sealed for the finale.
    const cap = S.cfg.len === "quick" ? 2 : S.cfg.len === "epic" ? 4 : 3;
    if (!c.twist && S.sealed.length < cap) {
      const can = act.filter((id) => !c.h[id].busted && !c.h[id].mate && !c.h[id].claimed && !S.sealed.some((s) => s.pid === id));
      const human = can.filter((id) => !this.by(id).bot);
      const id = pick(human.length ? human : can);
      if (id) { c.sealed = id; const h = c.h[id]; S.sealed.push({ pid: id, turn: S.turn + 1, q: c.q, text: h.text, opts: h.opts, right: h.right, ok: h.ok, pts: h.pts }); }
    }
    for (const id of act) {
      const h = c.h[id], st = this.by(id).st; if (!h) continue;
      const x = this.x(id), cast = Object.entries(c.votes).filter(([who, m]) => who !== id && m[id] !== undefined).map(([, m]) => m[id]);
      const why = h.busted ? `${this.name(c.busts.find((b) => b.of === id && b.ok).by)} caught them.` : c.twist || c.sealed === id ? null : h.spoken ? (h.claimed ? (cast.length ? `The room voted ${cast.filter((v) => v).length} yes, ${cast.filter((v) => !v).length} no.` : "Nobody objected.") : c.own[id] ? "They admitted they didn't do it." : "They never said they did it.") : WHY[h.k](h.a, x, h.ok);
      const row = { pid: id, why, text: h.text, state: h.busted ? "busted" : h.ok ? "done" : "fail", pts: 0 };
      if (h.ok) st.pulled++; else st.failed++;
      if (c.sealed === id) { row.state = "sealed"; row.text = null; }
      else if (h.ok) { row.pts = h.pts; this.gain(id, h.pts); }
      if (h.mate) { row.mate = h.mate; if (c.guess[id] === h.mate) { row.mateOk = true; row.pts += 200; this.gain(id, 200); } }
      list.push(row);
    }
    c.expose = c.twist ? list.sort((a, b) => (a.pid === c.who ? 1 : b.pid === c.who ? -1 : 0)) : shuffle(list).sort((a, b) => (a.state === "sealed" ? 1 : b.state === "sealed" ? -1 : 0));
    this.go("expose", 2500 + list.length * (list.length > 6 ? 2300 : 3000) + (c.twist ? 3000 : 1000));
  }

  scores() { const c = this.S.cur; for (const id in c.gains) { const p = this.by(id); if (p) p.score += c.gains[id]; }
    if (this.S.turn === 0) for (const p of this.S.players) if (!p.con) this.giveCon(p);
    this.go("scores", this.S.turn === 0 ? 14000 : TIME.scores); }

  askSeal(i) {
    const S = this.S, s = S.sealed[i];
    S.fin = { i, bets: {}, gains: {} };
    if (!s || !this.by(s.pid)) return i + 1 < S.sealed.length ? this.askSeal(i + 1) : this.cons();
    this.go("finAsk");
  }
  revealSeal() {
    const S = this.S, s = S.sealed[S.fin.i], g = S.fin.gains; let fooled = 0;
    S.fin.start = Object.fromEntries(S.players.map((p) => [p.id, p.score]));
    for (const p of S.players) { const b = S.fin.bets[p.id]; if (!b) continue; const ok = b.o === s.right; g[p.id] = ok ? b.amt : -b.amt; if (!ok) fooled++; }
    g[s.pid] = fooled * 150 + (s.ok ? s.pts : 0);
    for (const id in g) { const p = this.by(id); if (p) p.score = Math.max(0, p.score + g[id]); }
    this.go("finReveal");
  }
  cons() {
    const S = this.S, rows = S.players.filter((p) => p.con).map((p) => ({ pid: p.id, text: p.con.text, ok: CONS[p.con.i].ok(p, p.con.a), pts: p.con.pts }));
    S.ending = { rows, start: Object.fromEntries(S.players.map((p) => [p.id, p.score])) };
    for (const r of rows) if (r.ok) this.by(r.pid).score += r.pts;
    this.go("cons", 3500 + rows.length * (rows.length > 6 ? 2000 : 2700));
  }
  final() {
    const S = this.S, top = (f) => { const l = S.players.slice().sort((a, b) => f(b) - f(a)); return l[0] && f(l[0]) > 0 ? [l[0].id, f(l[0])] : null; };
    S.ending.awards = [["Smoothest Operator", ["mission done", "missions done"], (p) => p.st.pulled], ["Easiest to Push Around", ["changed answer", "changed answers"], (p) => p.st.swaps], ["Trigger Happy", ["wrong bust", "wrong busts"], (p) => p.st.bad], ["Human Lie Detector", ["correct bust", "correct busts"], (p) => p.st.good], ["Lone Wolf", ["time alone", "times alone"], (p) => p.st.alone], ["Most Suspicious Face", ["time accused", "times accused"], (p) => p.st.accused]]
      .map(([t, u, f]) => { const w = top(f); return w && { t, u: u[w[1] === 1 ? 0 : 1], pid: w[0], n: w[1] }; }).filter(Boolean);
    this.go("final", 0);
  }

  timeout() {
    const S = this.S, c = S.cur;
    switch (S.phase) {
      default: return this.nextTurn();
      case "learn": return this.lesson(S.learn.i + 1);
      case "round": return this.ask();
      case "gut": return this.deal();
      case "deal": return this.go("argue", (S.cfg.argue + (S.turn === 0 ? 20 : 0)) * 1000);
      case "argue": return this.lockIn();
      case "bust": { c.bust = null; const l = Math.max(c.saved, BLACKOUT + 5000); this.go("argue", l); S.total = Math.max(S.cfg.argue * 1000, l); return; }
      case "reveal": if (this.unsure().length) return this.go("own");
      // falls through
      case "own": return this.claimants().length ? this.go("claims") : this.exposeAll();
      case "claims": return this.exposeAll();
      case "expose": return this.scores();
      case "scores": return this.nextTurn();
      case "finIntro": return this.askSeal(0);
      case "finAsk": return this.revealSeal();
      case "finReveal": return S.fin.i + 1 < S.sealed.length ? this.askSeal(S.fin.i + 1) : this.cons();
      case "cons": return this.final();
    }
  }

  // Returns true when something visible changed.
  tick(dt) {
    const S = this.S;
    if (S.paused || S.phase === "lobby" || S.phase === "final") return false;
    const was = S.left; S.left -= dt;
    let changed = this.bots(dt);
    if (!S.early && this.everyoneDone()) { S.early = true; S.left = Math.min(S.left, S.phase === "learn" ? (S.learn.i === 4 ? 6500 : S.learn.i === 3 ? 4500 : 2200) : S.phase === "deal" ? 3500 : 1200); changed = true; }
    if (S.phase === "argue" && was > BLACKOUT && S.left <= BLACKOUT) changed = true;
    if (S.left <= 0) { this.timeout(); return true; }
    return changed;
  }
  everyoneDone() {
    const S = this.S, c = S.cur, live = this.act_().filter((id) => { const p = this.by(id); return p.conn || p.bot; });
    if (S.phase === "learn") { const h = S.players.filter((p) => p.conn && !p.bot); return S.total - S.left > 4000 && h.every((p) => S.learn.done[p.id] !== undefined); }
    if (S.phase === "deal") return S.total - S.left > 5000 && live.filter((id) => !this.by(id).bot).every((id) => c.seen[id]);
    if (S.phase === "gut") return S.total - S.left > 4500 && live.every((id) => c.pick[id] !== undefined);
    if (S.phase === "own") return S.total - S.left > 1500 && !this.unsure().length;
    if (S.phase === "claims") { const cl = this.claimants(); return S.total - S.left > 4000 && live.filter((id) => !this.by(id).bot).every((id) => { const need = cl.filter((k) => k !== id); return need.every((k) => c.votes[id] && c.votes[id][k] !== undefined); }); }
    if (S.phase === "finAsk") { const s = S.sealed[S.fin.i]; return S.total - S.left > 6000 && this.here().filter((p) => p.id !== s.pid).every((p) => S.fin.bets[p.id]); }
    return false;
  }
  bots(dt) {
    const S = this.S, c = S.cur; let ch = false; const chance = (perSec) => Math.random() < (perSec * dt) / 1000;
    for (const p of S.players) {
      if (!p.bot) continue;
      if (S.phase === "learn" && (S.learn.i === 1 || S.learn.i === 3) && S.learn.done[p.id] === undefined && chance(0.4)) { this.act(p.id, { t: "learn", v: S.learn.i === 1 ? Math.floor(Math.random() * 2) : 1 - (S.learn.pick[p.id] || 0) }); ch = true; }
      if (S.phase === "gut" && c.act.includes(p.id) && c.pick[p.id] === undefined && chance(0.45)) { this.act(p.id, { t: "pick", o: Math.floor(Math.random() * c.opts.length) }); ch = true; }
      if (S.phase === "argue" && c.act.includes(p.id)) {
        if (c.twist !== "paranoia" && chance(0.07)) { this.act(p.id, { t: "pick", o: Math.floor(Math.random() * c.opts.length) }); ch = true; }
        else if (S.left > BLACKOUT && chance(0.006)) { const o = pick(c.act.filter((i) => i !== p.id)); ch = this.act(p.id, { t: "bust", of: o, i: Math.floor(Math.random() * 4) }) || ch; }
      }
      if (S.phase === "finAsk" && !S.fin.bets[p.id] && chance(0.25)) { this.act(p.id, { t: "bet", o: Math.floor(Math.random() * 4), amt: pick([100, 300]) }); ch = true; }
    }
    return ch;
  }

  // One message from a phone. Returns true if accepted.
  act(id, m) {
    const S = this.S, p = this.by(id), c = S.cur; if (!p || !m) return false;
    const vip = this.vip() === p, inTurn = c && c.act.includes(id);
    switch (m.t) {
      case "pick": {
        const o = m.o | 0; if (!inTurn || S.paused || o < 0 || o >= c.opts.length) return false;
        if (S.phase === "gut") { c.pick[id] = c.first[id] = o; return true; }
        if (S.phase !== "argue" || c.pick[id] === o || c.hist.length > 400) return false;
        c.hist.push([id, c.pick[id], o, S.left <= BLACKOUT]); c.pick[id] = o; return true;
      }
      case "learn": {
        if (S.phase !== "learn" || S.paused) return false; const L = S.learn, k = LESSON.steps[L.i], o = m.v | 0;
        if (k === "pick" || k === "switch") { if (o < 0 || o > 1) return false; const was = L.pick[id]; L.pick[id] = o; if (k === "pick" || was !== o) L.done[id] = o; return true; }
        if (L.done[id] !== undefined) return false; L.done[id] = k === "bust" ? Math.max(0, Math.min(2, o)) : 1; return true;
      }
      case "seen": if (S.phase !== "deal" || !inTurn || c.seen[id]) return false; c.seen[id] = 1; return true;
      case "claim": if (!["argue", "own"].includes(S.phase) || !inTurn || !c.h[id].spoken || c.h[id].busted) return false; if (S.phase === "own") c.own[id] = 1; c.h[id].claimed = !!m.on; return true;
      case "mate": if (!["argue", "deal"].includes(S.phase) || !inTurn || !c.h[id].mate || !c.act.includes(m.of) || m.of === id) return false; c.guess[id] = m.of; return true;
      case "bust": {
        if (S.phase !== "argue" || S.paused || S.left <= BLACKOUT || !inTurn || c.twist === "mark" || c.twist === "mole") return false;
        const h = c.h[m.of]; if (!h || m.of === id || h.busted || c.busts.some((b) => b.by === id) || !h.opts[m.i | 0]) return false;
        const ok = h.right === (m.i | 0), t = this.by(m.of); if (!t) return false;
        const b = { by: id, of: m.of, text: h.opts[m.i | 0], ok };
        p.st.busts++; t.st.accused++;
        if (ok) { p.st.good++; p.score += 300; t.score = Math.max(0, t.score - 200); h.busted = true; }
        else { p.st.bad++; p.score = Math.max(0, p.score - 150); t.score += 150; }
        c.busts.push(b); c.bust = b; c.saved = S.left; this.go("bust"); return true;
      }
      case "vote": if (S.phase !== "claims" || !inTurn || m.of === id || !this.claimants().includes(m.of)) return false; (c.votes[id] = c.votes[id] || {})[m.of] = !!m.yes; return true;
      case "bet": {
        if (S.phase !== "finAsk" || id === S.sealed[S.fin.i].pid || S.fin.bets[id]) return false;
        const max = Math.max(300, p.score), amt = Math.min(max, Math.max(100, m.amt | 0)), o = m.o | 0; if (o < 0 || o > 3) return false;
        S.fin.bets[id] = { o, amt }; return true;
      }
      case "me": if (S.phase !== "lobby") return false; p.name = this.unique(String(m.name || "").replace(/[<>&"]/g, "").trim().slice(0, 12) || p.name, p); if (m.av) p.av = m.av; return true;
    }
    if (m.t === "bye") { p.conn = false; if (S.phase === "lobby") S.players = S.players.filter((x) => x !== p); return true; }
    if (!vip) return false;
    switch (m.t) {
      case "start": if (S.phase !== "lobby") return false; this.start(); return true;
      case "again": if (S.phase !== "final") return false; S.players = S.players.filter((x) => x.conn || x.bot); this.go("lobby", 0); S.cur = null; return true;
      case "bot": { if (S.phase !== "lobby" || S.players.length >= MAX_PLAYERS) return false; const n = BOTS.find((b) => !S.players.some((x) => x.name === b)); if (!n) return false; S.players.push({ id: "b" + Math.random().toString(36).slice(2, 9), token: null, name: n, av: Array.from({ length: 5 }, () => Math.floor(Math.random() * 60)), score: 0, conn: false, bot: true, st: freshStats(), con: null }); return true; }
      case "kick": { if (S.phase !== "lobby" || m.of === id) return false; S.players = S.players.filter((x) => x.id !== m.of); return true; }
      case "cfg": { if (S.phase !== "lobby") return false; const g = S.cfg; if (PLANS[m.len]) g.len = m.len; if ("teach" in m) g.teach = !!m.teach; if ("holiday" in m) g.holiday = !!m.holiday; if ("spoken" in m) g.spoken = !!m.spoken; if ([40, 60, 90].includes(m.argue)) g.argue = m.argue; return true; }
      case "nolearn": if (S.phase !== "learn") return false; S.paused = false; this.lesson(99); return true;
      case "pause": if (S.phase === "lobby" || S.phase === "final") return false; S.paused = !S.paused; return true;
      case "skip": if (S.paused || S.phase === "lobby" || S.phase === "final") return false; if (S.phase === "argue" && S.left > BLACKOUT) S.left = BLACKOUT; else S.left = 0; return true;
      case "end": if (S.phase === "lobby") return false; S.paused = false; S.players = S.players.filter((x) => x.conn || x.bot); S.cur = null; this.go("lobby", 0); return true;
    }
    return false;
  }

  // What one screen is allowed to see. Secrets never leave the server early.
  view(id) {
    const S = this.S, c = S.cur, ph = S.phase, vip = this.vip();
    const turnOn = c && !["lobby", "learn", "round", "finIntro", "finAsk", "finReveal", "cons", "final"].includes(ph);
    const v = {
      ver: VER, code: S.code, phase: ph, n: S.n, left: Math.max(0, S.left), total: S.total, paused: S.paused, cfg: S.cfg, turn: S.turn + 1, turns: S.plan.length, round: S.plan[S.turn] || 0, min: MIN_PLAYERS,
      players: S.players.map((p) => ({ id: p.id, name: p.name, av: p.av, score: p.score, on: p.conn || p.bot, bot: p.bot, vip: p === vip })),
    };
    if (ph === "learn") {
      const L = S.learn, k = LESSON.steps[L.i];
      v.learn = { i: L.i, of: LESSON.steps.length, k, q: LESSON.q, opts: LESSON.opts, in: Object.keys(L.done), picks: L.pick, need: S.players.filter((p) => p.conn && !p.bot).length, all: S.early, guess: LESSON.guess, right: S.early || (id && L.done[id] !== undefined) ? LESSON.right : null };
    }
    if (ph === "scores" && S.turn === 0) v.newCon = true;
    if (turnOn) {
      const dark = ph === "argue" && S.left <= BLACKOUT, t = v.cur = { show: c.show, name: C.SHOWS[c.show].name, how: C.SHOWS[c.show].how, qid: c.qid, title: c.title, q: c.q, opts: c.opts, act: c.act, dark, noBust: c.twist === "mark" || c.twist === "mole", swaps: dark ? null : c.hist.length };
      if (ph === "deal") t.seen = Object.keys(c.seen);
      if (ph === "gut") t.in = Object.keys(c.pick);
      else if (!dark) t.picks = c.pick;
      if (ph === "bust") t.bust = c.bust;
      if (c.res && !["gut", "deal", "argue", "bust"].includes(ph)) t.res = { ...c.res, ans: c.ans, why: c.why };
      if (ph === "claims") t.claims = this.claimants().map((k) => ({ pid: k, text: c.h[k].text, votes: Object.values(c.votes).filter((m) => m[k] !== undefined).length }));
      if (ph === "expose" || ph === "scores") { t.expose = c.expose; t.start = c.start; t.twist = c.twist && { kind: c.twist, who: c.who, opt: c.O === undefined ? null : c.opts[c.O] }; }
    }
    if (S.fin && (ph === "finAsk" || ph === "finReveal")) {
      const s = S.sealed[S.fin.i];
      v.fin = { i: S.fin.i + 1, of: S.sealed.length, pid: s.pid, turn: s.turn, q: s.q, opts: s.opts, in: Object.keys(S.fin.bets) };
      if (ph === "finReveal") Object.assign(v.fin, { right: s.right, ok: s.ok, pts: s.pts, bets: S.fin.bets, gains: S.fin.gains, start: S.fin.start });
    }
    if (ph === "finIntro") v.sealed = S.sealed.length;
    if (ph === "cons" || ph === "final") v.ending = S.ending;
    if (id) {
      const p = this.by(id); if (!p) return v;
      const me = v.me = { id, vip: p === vip, score: p.score, learned: ph === "learn" && S.learn.done[id] !== undefined ? S.learn.done[id] : null, con: p.con && ph !== "lobby" ? { text: p.con.text, pts: p.con.pts } : null, inTurn: !!(c && c.act.includes(id)) };
      if (turnOn && me.inTurn) {
        me.pick = c.pick[id];
        const h = c.h[id];
        if (h) { me.note = { ask: ph === "own" && this.unsure().includes(id), now: ph === "argue" && !v.cur.dark && KINDS[h.k] ? !!KINDS[h.k].ok(h.a, this.x(id)) : null, keep: !!(KINDS[h.k] && KINDS[h.k].keep), tip: h.tip || (h.spoken ? SPOKEN_TIP : TIP[h.k]), seen: !!c.seen[id], text: h.text, pts: h.pts, spoken: !!h.spoken, claimed: !!h.claimed, busted: !!h.busted, mate: !!h.mate }; me.guess = c.guess[id] || null; }
        if (ph === "argue") { me.bustUsed = c.busts.some((b) => b.by === id); if (!v.cur.noBust) me.sus = c.act.filter((o) => o !== id && this.by(o) && c.h[o]).map((o) => ({ id: o, opts: c.h[o].opts, busted: !!c.h[o].busted })); }
        if (ph === "claims") me.votes = c.votes[id] || {};
        if (ph === "scores") me.gain = p.score - (c.start[id] || 0);
      }
      if (v.fin) { me.bet = S.fin.bets[id] || null; me.sealed = v.fin.pid === id; if (me.sealed) me.secret = S.sealed[S.fin.i].text; }
    }
    return v;
  }
}
