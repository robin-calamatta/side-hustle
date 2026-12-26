import { avatar } from "./avatar.js";
import { connect } from "./net.js";
import * as A from "./audio.js";
import { VER } from "./ver.js";

const $ = (s) => document.querySelector(s), stage = $("#stage"), scene = $("#scene"), over = $("#over"), cast = $("#cast");
const pick = (l) => l[Math.floor(Math.random() * l.length)], esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const box = (t, cls) => `<table class="${cls || ""}"><tr><td>${t}</td></tr></table>`;
let saved = null, V = null, P = null, key = "", got = 0, jobs = [], room, net;

// ---------- stage furniture ----------
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,${(innerHeight - 1080 * s) / 2}px) scale(${s})`; }
addEventListener("resize", fit); fit();
{ let h = "", n = 0; const b = (x, y) => (h += `<i class="${n++ % 2 ? "o" : ""}" style="left:${x}px;top:${y}px"></i>`); for (let x = 14; x < 1900; x += 67) b(x, 12); for (let y = 74; y < 1050; y += 65) b(1886, y); for (let x = 1890 - 67; x > 0; x -= 67) b(x, 1046); for (let y = 1000; y > 40; y -= 65) b(14, y); $("#bulbs").innerHTML = h; }
$("#mic").innerHTML = `<svg viewBox="0 0 160 230" width="160" height="230"><path d="M62 118H98L92 216H68Z" fill="#2a1230"/><ellipse cx="80" cy="220" rx="46" ry="10" fill="#2a1230"/><circle cx="80" cy="66" r="58" fill="#ffb91d" stroke="#2a1230" stroke-width="7"/><path d="M27 44H133M22 66H138M27 88H133M58 13V119M80 9V123M102 13V119" stroke="#d68f00" stroke-width="4"/><rect x="24" y="100" width="112" height="20" rx="8" fill="#ef4a2f" stroke="#2a1230" stroke-width="6"/><circle cx="60" cy="54" r="13" fill="#fff" stroke="#2a1230" stroke-width="4"/><circle cx="100" cy="54" r="13" fill="#fff" stroke="#2a1230" stroke-width="4"/><circle cx="63" cy="55" r="6" fill="#2a1230"/><circle cx="103" cy="55" r="6" fill="#2a1230"/><path d="M45 34L70 40M115 34L90 40" stroke="#2a1230" stroke-width="7" stroke-linecap="round"/><path d="M80 76C66 64 48 74 38 86C56 92 72 90 80 82C88 90 104 92 122 86C112 74 94 64 80 76Z" fill="#2a1230"/><path d="M80 140L52 126V156ZM80 140L108 126V156Z" fill="#ef4a2f" stroke="#2a1230" stroke-width="5" stroke-linejoin="round"/></svg>`;

const fxc = $("#fx"), g2 = fxc.getContext("2d"); let bits = [], raf = 0;
function confetti(n, x, y) { const C = ["#ffb91d", "#fff3dc", "#12938c", "#ff8db0", "#5cc3ea", "#9ccb3b"]; for (let i = 0; i < n; i++) bits.push({ x: x === undefined ? Math.random() * 960 : x / 2, y: y === undefined ? -20 - Math.random() * 200 : y / 2, vx: (Math.random() - .5) * (x === undefined ? 2 : 13), vy: y === undefined ? 1 + Math.random() * 2 : -Math.random() * 11, r: Math.random() * 6, s: 4 + Math.random() * 7, c: pick(C) }); if (!raf) raf = requestAnimationFrame(drawFx); }
function drawFx() { g2.clearRect(0, 0, 960, 540); bits = bits.filter((b) => b.y < 560); for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy = Math.min(4.5, b.vy + .22); b.vx *= .985; b.r += .14; g2.save(); g2.translate(b.x, b.y); g2.rotate(b.r); g2.fillStyle = b.c; g2.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * Math.abs(Math.cos(b.r * 1.7)) + 1); g2.restore(); } raf = bits.length ? requestAnimationFrame(drawFx) : 0; if (!raf) g2.clearRect(0, 0, 960, 540); }

// ---------- host ----------
let line = 0;
function say(text, quiet) {
  const me = ++line, host = $("#host"), cap = $("#cap"); A.hush();
  cap.firstChild.textContent = text; cap.className = "on"; host.className = "say";
  const end = () => { if (me !== line) return; host.className = ""; setTimeout(() => { if (me === line) cap.className = ""; }, 1300); };
  const est = 900 + text.length * 58; if (quiet || !A.speak(text, end)) setTimeout(end, est); else setTimeout(end, est * 2 + 3000);
}
const later = (ms, f) => { const k = key; jobs.push(setTimeout(() => { if (k === key) f(); }, ms)); };

// ---------- people ----------
const els = {};
function person(p) {
  let e = els[p.id]; const sig = JSON.stringify([p.av, p.name]);
  if (!e) { const d = document.createElement("div"); d.className = "pl"; d.style.setProperty("--i", Object.keys(els).length); d.style.opacity = 0; d.style.transform = "translate(900px,-300px)"; cast.appendChild(d); e = els[p.id] = { d, x: 900, y: -300, s: 1, cls: "", sig: "" }; }
  if (e.sig !== sig) { e.sig = sig; e.d.innerHTML = `<div class="hop">${avatar(p.av)}</div><div class="bd"><svg viewBox="0 0 40 40"><path d="M10 21L17 28L30 12" fill="none" stroke="#2a1230" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="nm">${esc(p.name)}</div>`; }
  return e;
}
function place(id, x, y, s, cls, z) {
  const e = els[id]; if (!e) return; const far = Math.abs(e.x - x) + Math.abs(e.y - y) > 40; cls = cls || "";
  if (far && !cls.includes("slow")) { e.d.style.setProperty("--tw", (x > e.x ? 9 : -9) + "deg"); e.jump = (e.jump || 0) + 1; const j = e.jump; e.d.classList.remove("jump"); void e.d.offsetWidth; e.d.className = "pl jump"; setTimeout(() => { if (e.jump === j) e.d.className = "pl " + e.cls; }, 640); }
  else if (e.cls !== cls || !e.d.classList.contains("jump")) e.d.className = "pl " + cls;
  e.cls = cls; e.x = x; e.y = y; e.s = s; e.d.style.zIndex = z || Math.round(y);
  e.d.style.transform = `translate(${x - 75}px,${y - 190}px) scale(${s})`; e.d.style.opacity = 1; e.d.style.setProperty("--ns", s < .9 ? Math.min(1.35, .9 / s) : s > 1.4 ? .7 : 1);
}
const hide = (id) => { const e = els[id]; if (e) { e.d.style.opacity = 0; e.x = -999; } };
function row(ids, y, s, cls, x0, x1) { x0 = x0 || 290; x1 = x1 || 1830; const w = Math.min((x1 - x0) / ids.length, 210 * s + 40), st = (x0 + x1) / 2 - (w * ids.length) / 2; ids.forEach((id, i) => place(id, st + w * (i + .5), y, s, typeof cls === "function" ? cls(id) : cls)); }
const optBox = (n) => { const w = 1590 / n; return (i) => ({ x: 270 + w * i + 9, w: w - 18, c: 270 + w * (i + .5) }); };
function onOptions(cls) {
  const c = V.cur, B = optBox(c.opts.length), by = {};
  c.act.forEach((id) => { const o = c.picks[id]; if (o === undefined) return; (by[o] = by[o] || []).push(id); });
  for (const o in by) { const b = B(+o), l = by[o], per = Math.max(1, Math.min(l.length, Math.floor(b.w / 118))), rows = Math.ceil(l.length / per), s = rows > 2 ? .62 : rows > 1 ? .74 : .92; l.forEach((id, i) => { const r = Math.floor(i / per), inRow = Math.min(per, l.length - r * per), step = Math.min(b.w / inRow, 165 * s + 30); place(id, b.c + (i % per - (inRow - 1) / 2) * step, 796 - r * 155 * (s / .74) - 34 * s, s, cls(id, +o), 700 - r * 10); }); }
}
const nameOf = (id) => { const p = V.players.find((q) => q.id === id); return p ? p.name : "Someone"; };

// ---------- scenes ----------
// ---------- practice round ----------
const LESSON = {
  goal: { tone: "who", h: "Here's the whole game", say: ["Your phone gives you a secret mission.", "Do it out loud, while everyone argues about a silly question.", "And don't let anyone work out what it is. Tap “Got it” when you're ready."] },
  pick: { tone: "tot", how: "PRACTICE 1: tap an answer on your phone", say: ["Let's practise. Every turn starts with a silly question.", "Tap an answer. Your character goes and stands on it."] },
  note: { tone: "file", h: "Now your secret mission", say: ["Next, everyone gets a secret mission. That's where the big points are.", "Hold the red note on your phone to read it. Don't show anyone!"] },
  switch: { tone: "tot", how: "PRACTICE 2: argue out loud, then switch your answer", say: ["The practice mission was: get someone to change their answer.", "So talk! Convince people. You can switch answers any time.", "Go on, everyone tap the other answer."] },
  bust: { tone: "verdict", h: "I've got a secret mission too", say: ["Now watch me. I'm up to something.", "So... what's that brown stuff you pour on mashed potatoes?", "Go on. Say it. Say the word!", "Hit BUSTED on your phone, and guess my mission."] },
  score: { tone: "draft", h: "How you score", say: ["Finish your mission for the most points.", "I can't hear you! If your mission is out loud, tap “I did it” afterwards.", "Catch someone else's, or be on the popular answer, for a bit more.", "Most points at the end wins. That's it!"] },
};
function tell(lines) { let t = 0; lines.forEach((l) => { later(t, () => say(l)); t += 1700 + l.length * 68; }); }
function placePicks(L) { const by = {}, wait = []; all().forEach((id) => { const o = L.picks[id]; if (o === undefined) wait.push(id); else (by[o] = by[o] || []).push(id); }); const B = optBox(2); for (const o in by) by[o].forEach((id, i) => { const n = by[o].length, per = Math.min(n, 5), r = Math.floor(i / 5), step = Math.min(150, B(+o).w / per); place(id, B(+o).c + (i % 5 - (Math.min(5, n - r * 5) - 1) / 2) * step, 766 - r * 140, .8, L.in.includes(id) ? "ok" : "talk", 700 - r * 10); }); if (wait.length) row(wait, 520, .7, "talk", 500, 1420); }
const ROUNDS = { 1: ["Everyone for Themselves", "Everyone gets their own secret mission.", "Round one. Everyone gets their own secret mission."], 2: ["Partners in Crime", "New: two people may share the same mission. If your note says so, work out who your partner is and tap their name for +200.", "Round two. Some of you now share a mission with a secret partner."], 3: ["Something's Off", "New: these missions don't work the way you'd expect. Read your note carefully.", "Round three. Something's off. Read your note carefully."] };
const TWIST = { mark: (t) => [`Everyone was hunting ${nameOf(t.who)}`, `Plot twist! All of you were hunting ${nameOf(t.who)}.`], mole: (t) => [`${nameOf(t.who)} was the double agent`, `Plot twist! ${nameOf(t.who)} was the double agent.`], paranoia: () => ["Nobody had a real mission", "Plot twist! Everyone got the same note. You were all just paranoid."] };
const Q = {
  gut: ["Tap an answer on your phone.", "Pick an answer. You can change it later.", "Go with your gut, on your phones."],
  deal: ["Hold the note on your phone to read your secret mission.", "Secret missions are in. Read yours, and look innocent."],
  argue: ["Argue out loud! And get your secret mission done.", "Talk! Convince each other. Someone here is up to something."],
  mid: ["That was a suspicious amount of eye contact.", "Somebody here is working very hard.", "I've seen honest people. This isn't it.", "Interesting. Very interesting.", "Everyone suddenly has opinions."],
  dark: ["Lights out! Switch now if you want to. Nobody can see."], tie: ["A tie! Nobody scores. Somebody's smiling.", "Dead heat. How convenient."], win: ["The people have spoken.", "And there it is.", "Democracy. Terrible, isn't it?"],
  right: ["Correct! Take a bow.", "Caught red-handed!"], wrong: ["Wrong! Pay up.", "Completely innocent! Of that."],
  done: ["Oh, that was smooth.", "And nobody noticed!", "Beautiful. Horrible. Beautiful.", "You all fell for it."], fail: ["Tragic.", "We all saw that.", "A for effort. Actually, no.", "Not even close."], bust: ["Already caught.", "Busted, live on television."],
  scores: ["Here's the damage.", "Crime pays. Look.", "Let's see who's ahead."],
};
const qBox = (c) => { const n = c.q.length; return `<div class="q drop ${n > 105 || (c.title && n > 80) ? "xl" : n > 62 || c.title ? "l" : ""}">${box((c.title ? `<div class="ti d">${esc(c.title)}</div>` : "") + `<h2 class="d">${esc(c.q)}</h2>`)}</div>`; };
const badge = (c) => `<div class="badge d"><small>Turn ${V.turn} of ${V.turns}</small>${esc(c.name)}</div>`;
const OPC = ["#ffb91d", "#ff8db0", "#5cc3ea", "#9ccb3b", "#f4824a", "#c9a5f0"];
const opts = (c) => { const B = optBox(c.opts.length); return c.opts.map((o, i) => { const b = B(i); return `<div class="op up ${c.opts.length > 4 ? (o.length > 16 ? "s" : "m") : c.opts.length > 2 && o.length > 18 ? "m" : ""}" data-o="${i}" style="left:${b.x}px;width:${b.w}px;background:${OPC[i]};animation-delay:${.25 + i * .08}s">${box(esc(o))}</div>`; }).join(""); };
const board = (c) => badge(c) + `<div class="how pop">${esc(c.how)}</div>` + qBox(c) + opts(c);

function fileCard(tab, who, text, state, pts, extra) {
  const S = { done: "MISSION DONE", fail: "FAILED", busted: "BUSTED", sealed: "SEALED" };
  return `<div class="file" data-tab="${esc(tab)}"><h3 class="d">${esc(who)}</h3><p>${text ? esc(text) : "This file stays shut until the finale."}</p>${extra || ""}<div style="height:120px"></div><div class="stamp d ${state}" style="animation-delay:1s">${S[state]}${pts ? " +" + pts : ""}</div></div>`;
}
function parade(rows, tab, lead) { // Shows files one at a time, in step with the server clock.
  const per = (V.total - lead) / rows.length, el = V.total - V.left;
  rows.forEach((r, i) => { const at = lead * .6 + i * per - el; if (at < -per) return; later(Math.max(0, at), () => {
    over.innerHTML = fileCard(tab, nameOf(r.pid), r.text, r.state, r.pts, (r.why ? `<div class="mate">${esc(r.why)}</div>` : "") + (r.mate ? `<div class="mate">Partner: ${esc(nameOf(r.mate))}${r.mateOk ? ". Spotted them! +200" : ""}</div>` : "")); A.sfx("whoosh");
    const rest = V.players.map((p) => p.id).filter((id) => id !== r.pid); row(rest, 930, .5, "", 760, 1800); place(r.pid, 430, 800, 2.1, "", 900);
    later(1000, () => { A.sfx("stamp"); const e = els[r.pid]; if (e && e.x === 430) { e.cls = r.state === "done" ? "joy" : r.state === "sealed" ? "" : "sad"; e.d.className = "pl " + e.cls; } if (r.state === "done") confetti(50, 430, 560); if (per > 2500) say(r.state === "sealed" ? "That one stays secret until the finale." : pick(Q[r.state === "busted" ? "bust" : r.state])); });
  }); });
}
function columns(start, gains) {
  const ps = V.players.slice(), max = Math.max(600, ...ps.map((p) => p.score), ...ps.map((p) => start[p.id] || 0)), w = Math.min(190, 1560 / ps.length), x0 = 1060 - (w * ps.length) / 2, H = (s) => 70 + 470 * (s / max);
  over.innerHTML = ps.map((p, i) => { const g = gains ? gains(p) : p.score - (start[p.id] || 0); return `<div class="col" data-p="${p.id}" style="left:${x0 + w * i + 8}px;width:${w - 16}px;height:${H(start[p.id] || 0)}px;background:${OPC[i % 6]}"><b class="d">${start[p.id] || 0}</b>${g ? `<i>${g > 0 ? "+" : ""}${g}</i>` : ""}</div>`; }).join("");
  ps.forEach((p, i) => place(p.id, x0 + w * (i + .5), 960 - H(start[p.id] || 0) - 40, Math.min(.85, w / 200), ""));
  later(900, () => { A.sfx("coin"); ps.forEach((p, i) => { const e = over.querySelector(`[data-p="${p.id}"]`); e.style.height = H(p.score) + "px"; place(p.id, x0 + w * (i + .5), 960 - H(p.score) - 40, Math.min(.85, w / 200), "slow"); const b = e.firstChild, a = start[p.id] || 0, t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / 1400); b.textContent = Math.round(a + (p.score - a) * k); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); });
}
const all = () => V.players.map((p) => p.id);
const crown = () => V.players.slice().sort((a, b) => b.score - a.score);

const SC = {
  lobby() {
    A.play("lobby"); stage.dataset.tone = "lobby"; const word = (w, o) => w.split("").map((c, i) => `<span style="--i:${i + o}">${c}</span>`).join("");
    const url = location.origin + "/play?r=" + V.code, q = qrcode(0, "M"); q.addData(url); q.make();
    scene.innerHTML = `<div class="logo d">${word("SIDE", 0)}<br><em>${word("HUSTLE", 4)}</em></div><div class="lede"></div>${/^(localhost|127\.)/.test(location.hostname) ? `<div class="warn">Phones can't reach “localhost”. Open this page with the address that “npm run party” prints, or deploy it.</div>` : ""}<div class="join pop">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}<div class="code d">${V.code}</div><p>Scan with your phone's camera,<br>or go to ${esc(location.host)}</p></div>`;
    say("Scan the code with your phone to join.");
  },
  learn() {
    const L = V.learn, D = LESSON[L.k]; stage.dataset.tone = D.tone; A.play(L.k === "note" || L.k === "bust" ? "sneak" : "show"); A.sfx("whoosh");
    const bar = `<div class="badge d"><small>Practice</small>Step ${L.i + 1} of ${L.of}</div><div class="rdy"></div>`, head = `<div class="sl" style="top:158px;left:110px;width:1700px"><h1 class="d pop" style="font-size:80px">${D.h}</h1></div>`;
    if (L.k === "pick" || L.k === "switch") { const B = optBox(2); scene.innerHTML = bar + `<div class="how pop" style="color:var(--gold);font-size:36px;left:420px;width:1080px">${D.how}</div><div class="q drop">${box(`<h2 class="d">${esc(L.q)}</h2>`)}</div>` + L.opts.map((o, i) => `<div class="op up" style="left:${B(i).x}px;width:${B(i).w}px;background:${OPC[i]}">${box(esc(o))}</div>`).join(""); }
    else if (L.k === "goal") scene.innerHTML = bar + head + `<div class="trio">${[["1", "Get a secret mission", "It's on your phone. Only you can see it."], ["2", "Do it out loud", "While everyone argues about a silly question."], ["3", "Don't get caught", "Watch the others. They have missions too."]].map((t, i) => `<div class="pop" style="animation-delay:${.6 + i * 2.6}s"><b class="d">${t[0]}</b><h3 class="d">${t[1]}</h3><p>${t[2]}</p></div>`).join("")}</div>`;
    else if (L.k === "note") scene.innerHTML = bar + head + `<div class="hold up"><div class="note2"><span class="d">Hold to peek</span></div><div class="finger">${"<svg viewBox='0 0 60 80' width='110' height='147'><path d='M22 8Q30 0 38 8V38L52 42Q58 45 56 54L52 78H20L6 54Q4 46 12 46L22 52Z' fill='#fff3dc' stroke='#2a1230' stroke-width='5' stroke-linejoin='round'/></svg>"}</div></div><div class="sl" style="top:690px"><p>Press and hold the red note. Let go to hide it.</p></div>`;
    else if (L.k === "bust") scene.innerHTML = bar + head + `<div class="tbub pop"><p>“What's that brown stuff you pour on mashed potatoes? Say it. <b>Say the word!</b>”</p></div><div class="ans"></div>`;
    else scene.innerHTML = bar + head + `<div class="pay">${[["+150 to 500", "Finish your secret mission", "gold"], ["+300", "Work out someone else's mission", "lime"], ["+100", "Be on the most popular answer", "sky"], ["−150", "Accuse someone and get it wrong", "pink"]].map((r, i) => `<div class="up" style="animation-delay:${.3 + i * .5}s;background:var(--${r[2]})"><b class="d">${r[0]}</b><span>${r[1]}</span></div>`).join("")}</div>`;
    tell(D.say);
  },
  round() { A.play("show"); A.sfx("fan"); const r = ROUNDS[V.round]; stage.dataset.tone = ["", "who", "tot", "file"][V.round]; scene.innerHTML = `<div class="big d drop" style="top:120px;font-size:110px;color:var(--gold)">ROUND ${V.round}</div><div class="big d pop" style="top:260px;font-size:118px;line-height:1.05;animation-delay:.4s">${r[0]}</div><div class="big up" style="top:530px;left:360px;width:1200px;font-weight:700;font-size:44px;line-height:1.25;text-shadow:none;animation-delay:.7s">${r[1]}</div>`; row(all(), 930, .85, "joy"); say(r[2]); },
  gut() { const c = V.cur; A.play("show"); stage.dataset.tone = c.show; scene.innerHTML = board(c); A.sfx("whoosh"); say((c.title ? c.title + ". " : "") + c.q); later(6500, () => { if (V.phase === "gut") say(pick(Q.gut)); }); },
  deal() { ready(); A.play("sneak"); say(pick(Q.deal)); over.innerHTML = `<div class="how pop" style="top:440px;color:var(--gold);font-size:40px">Hold the red note on your phone</div>`; onOptions(() => ""); later(700, () => { V.cur.act.forEach((id, i) => { const e = els[id]; if (!e) return; const d = document.createElement("div"); d.className = "fly"; d.style.transform = "translate(80px,860px) rotate(-30deg)"; d.style.transitionDelay = i * .12 + "s"; over.appendChild(d); void d.offsetWidth; d.style.transform = `translate(${e.x - 43}px,${e.y - 130}px) rotate(380deg)`; d.style.opacity = 0; setTimeout(() => A.sfx("pop", i), 800 + i * 120); }); }); },
  argue() { ready(); A.play("sneak"); if (P && P.phase === "deal") say(pick(Q.argue)); later(V.left * .5, () => { if (!V.cur.dark && V.phase === "argue") say(pick(Q.mid)); }); if (V.cur.noBust) over.innerHTML = `<div class="how" style="top:466px;color:var(--gold);left:560px;width:800px">The BUSTED button is out of order. How odd.</div>`; },
  bust() {
    const b = V.cur.bust, A1 = esc(nameOf(b.by)), B1 = esc(nameOf(b.of)), el = V.total - V.left; A.sfx("siren"); all().forEach((id) => { if (id !== b.by && id !== b.of) hide(id); });
    over.innerHTML = `<div class="sir"></div><div class="spot"></div><div class="bh d">${A1} accuses <em>${B1}</em></div><div class="who2" style="left:90px"><small>Accuser</small><b class="d">${A1}</b></div><div class="who2 red" style="left:1290px"><small>Accused</small><b class="d">${B1}</b></div><div class="acc"><b>${B1}, your secret mission is:</b><p>${esc(b.text)}</p></div><div class="arrow">→</div><div class="verd d"></div>`;
    place(b.by, 360, 850, 1.9, "nolab", 990); place(b.of, 1560, 850, 1.9, "nolab", 990); cast.style.zIndex = 3; over.style.zIndex = 2; say(`${nameOf(b.by)} is accusing ${nameOf(b.of)}!`);
    later(Math.max(0, 3300 - el), () => A.sfx("drum")); later(Math.max(0, 4500 - el), () => {
      A.sfx(b.ok ? "win" : "lose"); const w = b.ok ? b.by : b.of, l = b.ok ? b.of : b.by; els[w].d.className = "pl " + (els[w].cls = "joy nolab"); els[l].d.className = "pl " + (els[l].cls = "sad nolab"); if (b.ok) confetti(90, 360, 500);
      over.querySelector(".verd").innerHTML = `<span style="color:${b.ok ? "var(--lime)" : "var(--pink)"}">${b.ok ? "CAUGHT!" : "WRONG!"}</span><small>${b.ok ? `That really was ${B1}'s mission. ${A1} gets 300, ${B1} loses 200.` : `That isn't ${B1}'s mission. ${A1} pays ${B1} 150.`}</small>`; over.querySelector(".verd").className = "verd d go";
      say(b.ok ? `Caught! That was ${nameOf(b.of)}'s mission.` : `Wrong! That's not ${nameOf(b.of)}'s mission.`);
    });
  },
  reveal() {
    ready(); A.play("show"); const c = V.cur, r = c.res; onOptions(() => ""); A.sfx("drum");
    later(1300, () => { scene.querySelectorAll(".op").forEach((e, i) => { const n = c.act.filter((id) => c.picks[id] === i).length; e.className = e.className.replace(" up", "") + (r.win.includes(i) ? " win" : " lose"); e.insertAdjacentHTML("beforeend", `<div class="n d pop">${n}</div>`); }); onOptions((id, o) => (r.win.includes(o) ? "joy" : "")); A.sfx(r.tie ? "lose" : "win"); if (!r.tie) confetti(80); over.innerHTML = `<div class="how pop" style="top:466px;font-size:44px;left:300px;width:1320px;text-shadow:0 5px 0 var(--ink)">${r.why ? esc(r.why) : r.tie ? "It's a tie. Nobody scores!" : `+${r.pts} each`}</div>`; say(r.why ? `It's ${c.opts[r.ans].toLowerCase()}. ${r.why}` : pick(r.tie ? Q.tie : Q.win)); });
  },
  own() { stage.dataset.tone = "file"; scene.innerHTML = `<div class="big d pop" style="top:170px;font-size:104px">Did you do it?</div><div class="big up" style="top:330px;left:310px;width:1300px;font-weight:700;font-size:44px;line-height:1.3;text-shadow:none">If your mission was something you do out loud, your phone is asking you now. I can't hear you, so you have to tell me.</div>`; row(all(), 930, .8, ""); A.sfx("ding"); say("Out-loud missions: did you do it? Answer on your phone."); },
  claims() { stage.dataset.tone = "file"; const l = V.cur.claims, two = l.length > 3, w = two ? 800 : 1200; scene.innerHTML = `<div class="big d pop" style="top:80px;font-size:92px">Did it really happen?</div><div class="big" style="top:196px;font-weight:700;font-size:36px;text-shadow:none">They say they did their mission out loud. Vote on your phones.</div>` + l.map((k, i) => `<div class="claim pop" style="left:${two ? 130 + (i % 2) * 850 : 360}px;top:${280 + Math.floor(i / (two ? 2 : 1)) * (l.length > 6 ? 105 : 150)}px;width:${w}px;animation-delay:${i * .12}s"><b>${esc(nameOf(k.pid))}</b><p>${esc(k.text)}</p></div>`).join(""); row(all(), 930, .62, ""); A.sfx("ding"); say("Witnesses, did that really happen? Vote now."); },
  expose() {
    stage.dataset.tone = "file"; A.play("sneak"); const c = V.cur, t = c.twist; let lead = 2500;
    if (t) { const w = TWIST[t.kind](t); lead = 5000; scene.innerHTML = `<div class="big d pop" style="top:90px;font-size:60px;color:var(--gold)">PLOT TWIST</div><div class="big d drop" style="top:180px;font-size:104px;line-height:1.05;left:160px;width:1600px">${esc(w[0])}</div>`; A.sfx("out"); say(w[1]); later(lead * .6 + 300, () => (scene.innerHTML = "")); }
    else { scene.innerHTML = `<div class="big d pop" style="top:90px;font-size:96px">What were you all up to?</div>`; say("Time to see everyone's secret mission."); later(lead * .6, () => (scene.innerHTML = "")); }
    row(all(), 930, .7, ""); parade(c.expose, "Secret mission", lead);
  },
  scores() { stage.dataset.tone = "file"; A.play("show"); scene.innerHTML = `<div class="big d pop" style="top:96px;font-size:76px">${V.turn === V.turns ? "Before the finale" : "Points so far"}</div>`; columns(V.cur.start); if (V.newCon) { say("One extra: look at the purple note on your phone."); later(5000, () => { over.insertAdjacentHTML("beforeend", `<div class="sl pop" style="top:200px;left:460px;width:1000px;background:var(--plum);border:9px solid var(--ink);border-radius:30px;padding:26px 40px 32px"><h1 class="d" style="font-size:58px;color:var(--gold)">New: your Long Con</h1><p style="font-size:34px;margin-top:12px">A bonus secret mission that lasts the whole game. It's the purple note on your phone.</p></div>`); say("That's your long con. It lasts the whole game."); }); } else say(pick(Q.scores)); },
  finIntro() { stage.dataset.tone = "file"; A.play("sneak"); A.sfx("fan"); scene.innerHTML = `<div class="big d drop" style="top:90px;font-size:150px;color:var(--gold)">The Sealed Files</div><div class="big up" style="top:290px;left:310px;width:1300px;font-weight:700;font-size:44px;line-height:1.3;text-shadow:none">${V.sealed} secret missions were never revealed. Guess what they were and bet your points on it. Fool someone and you get 150.</div>` + Array.from({ length: V.sealed }, (_, i) => `<div class="pop" style="position:absolute;left:${960 - V.sealed * 130 + i * 260}px;top:500px;width:220px;height:160px;background:var(--paper);border:8px solid var(--ink);border-radius:12px;transform:rotate(${i % 2 ? 5 : -6}deg);animation-delay:${.5 + i * .25}s"><div class="stamp d sealed" style="font-size:32px;right:12px;bottom:40px;padding:10px 14px;border-width:6px">SEALED</div></div>`).join(""); row(all(), 930, .75, ""); say("Some missions stayed secret. Now guess what they were, and bet on it."); },
  finAsk() { const f = V.fin; stage.dataset.tone = "file"; A.play("sneak"); scene.innerHTML = finBoard(f); place(f.pid, 400, 800, 2, "", 900); say(`What was ${nameOf(f.pid)} up to? Place your bets.`); },
  finReveal() { const f = V.fin; if (!scene.querySelector(".fo")) scene.innerHTML = finBoard(f); A.sfx("drum"); place(f.pid, 400, 800, 2, "", 900); later(1500, () => { scene.querySelectorAll(".fo").forEach((e, i) => e.className = "fo " + (i === f.right ? "y" : "x")); A.sfx("stamp"); confetti(70, 1200, 500); say(`${f.ok ? "That's it! And they got away with it." : "That's it! And they still blew it."}`); }); later(4000, () => { scene.innerHTML = `<div class="big d" style="top:60px;font-size:84px">The bets</div>`; columns(f.start, (p) => f.gains[p.id] || 0); }); },
  cons() { stage.dataset.tone = "lone"; A.play("show"); A.sfx("fan"); scene.innerHTML = `<div class="big d drop" style="top:100px;font-size:140px">The Long Cons</div><div class="big" style="top:270px;font-weight:700;font-size:42px;text-shadow:none">What everyone was really doing all night.</div>`; later(1900, () => (scene.innerHTML = "")); row(all(), 930, .7, ""); say("One last thing. Your long cons."); parade(V.ending.rows.map((r) => ({ pid: r.pid, text: r.text, state: r.ok ? "done" : "fail", pts: r.ok ? r.pts : 0 })), "The Long Con", 3500); },
  final() {
    stage.dataset.tone = "draft"; A.play("lobby"); A.sfx("fan"); const l = crown(), w = l[0], top = l.filter((p) => p.score === w.score), names = top.map((p) => p.name).join(" and "), X = [960, 600, 1320], H = [330, 230, 170];
    scene.innerHTML = `<div class="big d drop" style="top:56px;font-size:118px">${top.length > 1 ? "It's a tie!" : esc(w.name) + " wins!"}</div>` + l.slice(0, 3).map((p, i) => `<div class="up" style="position:absolute;left:${X[i] - 165}px;top:${840 - H[i]}px;width:330px;height:${H[i] + 250}px;background:${OPC[[0, 2, 1][i]]};border:9px solid var(--ink);border-radius:22px 22px 0 0;text-align:center"><div class="d" style="font-size:58px;padding-top:74px">${p.score}</div></div>`).join("") + V.ending.awards.map((a, i) => `<div class="aw pop" style="left:${i % 2 ? 1430 : 70}px;top:${230 + Math.floor(i / 2) * 190}px;animation-delay:${2 + i * .8}s"><b class="d">${a.t}</b><span>${esc(nameOf(a.pid))}, ${a.n} ${a.u}</span></div>`).join("");
    l.slice(0, 3).forEach((p, i) => place(p.id, X[i], 840 - H[i] + 4, i ? 1.15 : 1.5, p.score === w.score ? "joy" : "", 800)); row(l.slice(3).map((p) => p.id), 950, .6, "", 330, 1680);
    [0, 900, 1900, 3200, 5000].forEach((t) => later(t, () => confetti(130))); say(`${names} ${top.length > 1 ? "win" : "wins"}! Count your belongings on the way out.`);
  },
};
const finBoard = (f) => `<div class="badge d" style="top:70px"><small>Sealed file ${f.i} of ${f.of}</small>Place your bets</div><div class="big" style="left:560px;width:1140px;top:70px;font-weight:700;font-size:32px;line-height:1.2;text-shadow:none">Turn ${f.turn}: “${esc(f.q)}”</div><div class="big d" style="left:560px;width:1140px;top:170px;font-size:58px;line-height:1.05">What was ${esc(nameOf(f.pid))}'s secret mission?</div>` + f.opts.map((o, i) => `<div class="fo up" style="top:${290 + i * 132}px;animation-delay:${i * .12}s">${box(esc(o))}</div>`).join("");
function ready() { const c = V.cur; stage.dataset.tone = c.show; if (!scene.querySelector(".op") || !scene.querySelector(".q") || scene.dataset.q !== c.qid) scene.innerHTML = board(c); }

function update() { // Runs on every message, for things that change inside a scene.
  const c = V.cur, ph = V.phase; if (c) scene.dataset.q = c.qid;
  if (ph === "lobby") { const ids = all(), n = V.players.filter((p) => p.on).length; row(ids, 930, ids.length > 7 ? .82 : 1, "talk", 230, 1860); const need = V.min - n, l = scene.querySelector(".lede"); if (l) l.textContent = !n ? "Everyone gets a secret mission. Scan to join." : need > 0 ? `${need} more ${need === 1 ? "player" : "players"} to start.` : `${(V.players.find((p) => p.vip) || {}).name || "The first player"} can start the show.`; }
  if (ph === "learn") {
    const L = V.learn, r = scene.querySelector(".rdy"), done = V.players.filter((p) => !p.bot && L.in.includes(p.id)).length; if (r) r.textContent = L.all ? "Everyone's ready!" : `${done} of ${L.need} ready`;
    if (L.k === "pick" || L.k === "switch") placePicks(L); else row(all(), L.k === "goal" || L.k === "score" ? 940 : 930, .66, (id) => (L.in.includes(id) ? "ok" : ""));
    const an = scene.querySelector(".ans"); if (an && L.all && !an.innerHTML) { an.innerHTML = `<div class="pop"><small>My secret mission was</small><p>${esc(L.guess[L.right])}</p></div>`; A.sfx("win"); jobs.forEach(clearTimeout); jobs = []; say("Got me! In the real game, you do that to each other."); }
    if (L.k === "switch" && L.all && !scene.dataset.sw) { scene.dataset.sw = 1; jobs.forEach(clearTimeout); jobs = []; A.sfx("win"); say("People switched, so that mission is complete. That's the game!"); }
    if (L.k !== "switch") delete scene.dataset.sw;
  }
  if (ph === "deal") onOptions((id) => (c.seen && c.seen.includes(id) ? "ok" : ""));
  if (ph === "gut") row(c.act, 750, .85, (id) => (c.in.includes(id) ? "ok" : "talk"));
  const dark = !!(ph === "argue" && c.dark); if (dark && !stage.classList.contains("isdark")) { A.sfx("out"); A.play("dark"); say(pick(Q.dark)); }
  stage.classList.toggle("isdark", dark);
  if (ph === "argue") { if (dark) row(c.act.slice().sort((a, b) => (a < b ? -1 : 1)), 720, 1, "talk"); else onOptions((id) => "talk"); }
  if (ph === "finAsk") row(all().filter((i) => i !== V.fin.pid), 930, .5, (id) => (V.fin.in.includes(id) ? "ok" : ""), 760, 1800);
}

function onState(v) {
  if (v.ver && v.ver !== VER && sessionStorage.sh_ver !== String(v.ver)) { sessionStorage.sh_ver = v.ver; location.reload(); return; } // The game was updated: fetch the new screens.
  if (v.hold) $("#paused").innerHTML = `<div class="d">HANG ON</div><p>Waiting for ${v.hold.map(esc).join(", ")} to come back.</p>`; else if (v.paused) $("#paused").innerHTML = `<div class="d">PAUSED</div><p>Snack break. The host's phone can start the show again.</p>`;
  P = V; V = v; got = performance.now();
  const ids = {}; v.players.forEach((p, i) => { ids[p.id] = 1; const e = person(p); if (P && !P.players.some((q) => q.id === p.id)) A.sfx("pop", i); e.d.style.setProperty("--i", i); e.d.firstChild.style.opacity = p.on ? 1 : .3; });
  for (const id in els) if (!ids[id]) { els[id].d.remove(); delete els[id]; }
  if (P && P.cur && v.cur && P.cur.picks && v.cur.picks && v.phase === "argue") for (const id in v.cur.picks) if (P.cur.picks[id] !== undefined && P.cur.picks[id] !== v.cur.picks[id]) A.sfx("hop");
  if (P && P.phase === "gut" && v.phase === "gut" && v.cur.in.length > P.cur.in.length) A.sfx("pop", v.cur.in.length);
  if (P && P.phase === "finAsk" && v.phase === "finAsk" && v.fin.in.length > P.fin.in.length) A.sfx("coin");
  stage.classList.toggle("ispaused", v.paused); if (v.paused) { A.hush(); jobs.forEach(clearTimeout); jobs = []; }
  if (P && P.paused && !v.paused) key = ""; // Restart scene timers after a pause.
  const k = v.phase + ":" + v.n; strip(v);
  stage.dataset.ph = k;
  if (k !== key) { key = k; jobs.forEach(clearTimeout); jobs = []; over.innerHTML = ""; over.style.zIndex = cast.style.zIndex = ""; stage.classList.remove("isdark"); all().forEach((id) => (els[id].cls = "")); if (!v.paused) SC[v.phase](); if (v.phase === "lobby") corner(""); else corner(`Join any time<b class="d">${v.code}</b>`);
    if (v.phase === "gut") { try { const s = JSON.parse(localStorage.sh_seen || "[]"); s.push(v.cur.qid); localStorage.sh_seen = JSON.stringify(s.slice(-300)); } catch (e) {} } }
  if (!v.paused) update();
}
const STEP = { gut: 0, deal: 1, argue: 2, bust: 2, reveal: 3, own: 3, claims: 3, expose: 3, scores: 3 };
function strip(v) { const e = $("#strip"), i = STEP[v.phase], on = i !== undefined && v.phase !== "bust" && !(v.cur && v.cur.dark); e.className = on ? "on" : ""; if (on && e.dataset.i !== String(i)) { e.dataset.i = i; e.innerHTML = ["Pick an answer", "Read your mission", "Argue out loud", "Results"].map((t, n) => `<span class="${n === i ? "now" : n < i ? "was" : ""}">${n + 1}. ${t}</span>`).join(""); } }
const corner = (h) => ($("#corner").innerHTML = h);
let lastTick = 99;
setInterval(() => { // The big clock.
  const c = $("#clock"), show = V && ["gut", "deal", "argue", "own", "claims", "finAsk"].includes(V.phase) && !V.paused; c.className = show ? "on" : ""; if (!show) return;
  const left = Math.max(0, V.left - (performance.now() - got)), s = Math.ceil(left / 1000); c.querySelector("b").textContent = s; c.querySelector(".t1").style.strokeDashoffset = 100 - (100 * left) / V.total;
  if (s <= 8 && V.phase === "argue") c.className = "on hot"; if (s !== lastTick && s <= 5 && s > 0) A.sfx("tick"); lastTick = s;
}, 100);

// ---------- start up ----------
async function open() {
  let r = saved;
  if (r) { const i = await fetch("/api/room/" + r.code).then((x) => x.json()).catch(() => ({})); if (!i.ok) r = null; }
  if (!r) { r = await fetch("/api/rooms", { method: "POST" }).then((x) => x.json()); if (!r.code) throw 0; try { } catch (e) {} }
  r.at = Date.now(); saved = r; try { sessionStorage.sh_room = localStorage.sh_room = JSON.stringify(r); } catch (e) {}
  room = r; let seen = []; try { seen = JSON.parse(localStorage.sh_seen || "[]"); } catch (e) {}
  net = connect(`/ws/${r.code}?role=tv&key=${r.key}`, { hello: () => ({ t: "seen", ids: seen }), onState, onError: () => { forget(); location.reload(); }, onStatus: (o) => stage.classList.toggle("offline", !o) });
}
const boot = () => open().catch(() => { corner("Can't reach the server. Trying again."); setTimeout(boot, 3000); });
const forget = () => { try { sessionStorage.removeItem("sh_room"); localStorage.removeItem("sh_room"); } catch (e) {} saved = null; };
const wakeLock = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").catch(() => {}); };
const openShow = () => { $("#gate").remove(); A.unlock(); boot(); wakeLock(); };
document.addEventListener("visibilitychange", wakeLock);
(async () => {
  let mine = null, other = null; try { mine = JSON.parse(sessionStorage.sh_room || "null"); other = JSON.parse(localStorage.sh_room || "null"); } catch (e) {}
  if (mine) { // This screen was refreshed: go straight back into the game. Sound returns on the first click or key.
    saved = mine; $("#gate").remove(); $("#snd").className = "on"; const on = () => { A.unlock(); $("#snd").className = ""; removeEventListener("click", on); removeEventListener("keydown", on); }; addEventListener("click", on); addEventListener("keydown", on); boot(); return;
  }
  $("#gate").onclick = openShow; $("#gate").focus();
  if (other && Date.now() - (other.at || 0) < 6 * 3600e3) { // Opened again after closing the tab: offer the game that was running.
    const i = await fetch("/api/room/" + other.code).then((x) => x.json()).catch(() => ({})); if (!i.ok || !i.seats || !$("#gate")) return;
    saved = other; $("#gate i").textContent = `Carry on with room ${other.code}`; const n = document.createElement("button"); n.id = "fresh"; n.textContent = "Start a new room instead"; n.onclick = () => { n.remove(); forget(); openShow(); }; stage.appendChild(n); $("#gate").onclick = () => { n.remove(); openShow(); };
  }
})();
let mt; addEventListener("mousemove", () => { stage.classList.add("mouse"); clearTimeout(mt); mt = setTimeout(() => stage.classList.remove("mouse"), 2500); });
const tog = (k) => { if (k === "full") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; } A.setOn(k, !A.isOn(k)); $(`#ctl [data-k=${k}]`).className = A.isOn(k) ? "" : "no"; };
$("#ctl").onclick = (e) => { const k = e.target.dataset.k; if (k) tog(k); };
addEventListener("keydown", (e) => { const k = { m: "music", v: "voice", f: "full" }[e.key]; if (k && !$("#gate")) tog(k); });
