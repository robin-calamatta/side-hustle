import { avatar } from "./avatar.js";
import { connect } from "./net.js";
import * as A from "./audio.js";

const $ = (s) => document.querySelector(s), stage = $("#stage"), scene = $("#scene"), over = $("#over"), cast = $("#cast");
const pick = (l) => l[Math.floor(Math.random() * l.length)], esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const box = (t, cls) => `<table class="${cls || ""}"><tr><td>${t}</td></tr></table>`;
let V = null, P = null, key = "", got = 0, jobs = [], room, net;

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
const SLIDES = [
  ["It looks like a game show", "Silly questions. Loud opinions. Nothing suspicious here.", "Welcome to Side Hustle, a perfectly normal game show.", () => demoAv([[1, 1, 0, 1, 1], [3, 0, 1, 0, 2], [4, 3, 3, 1, 0]])],
  ["Pick, then argue", "Lock in a gut answer. Then change it whenever you like, right up to the buzzer.", "Pick an answer, then argue. You can switch sides any time.", () => `<div class="op pop" style="position:absolute;top:200px;left:0;width:360px;height:100px">${box("This one")}</div><div class="op pop" style="position:absolute;top:200px;left:440px;width:360px;height:100px;background:var(--pink)">${box("That one")}</div><div style="left:120px;top:0;width:150px;animation:cross 2.6s ease-in-out infinite">${avatar([8, 5, 0, 1, 4])}</div><style>@keyframes cross{0%,30%{transform:none}45%{transform:translate(220px,-90px) rotate(12deg)}60%,90%{transform:translate(440px,0)}100%{transform:none}}</style>`],
  ["But you've got a hustle", "Your phone has a secret mission. That's where the real points are. Hold the note to peek.", "But your phone has a secret mission. That's the real game.", () => `<div class="phone up" style="left:120px;top:0"><div>Get Sam to change their answer</div></div><div class="phone up" style="left:315px;top:0;animation-delay:.25s"><div>Make the vote end in a tie</div></div><div class="phone up" style="left:510px;top:0;animation-delay:.5s"><div>Get someone to say “gravy”</div></div>`],
  ["Smell something? BUSTED!", "Choose who, then what they're up to. Right: +300. Wrong: you hand them 150.", "Someone being weird? Hit busted, and name their hustle.", () => `<div class="d" style="left:0;width:800px;top:60px;text-align:center;font-size:170px;color:var(--gold);text-shadow:0 12px 0 var(--ink);animation:hot .5s infinite">BUSTED!</div>`],
  ["Then the lights go out", "For the last 8 seconds nobody can see who's switching.", "In the last eight seconds, the lights go out. Trust no one.", () => `<div style="left:-100px;top:-10px;width:1000px;height:320px;background:#120618;border-radius:40px"></div>` + [130, 340, 550].map((x) => `<div class="isdark" style="left:${x}px;top:70px;width:130px"><div class="pl" style="position:static">${avatar([1, 0, x === 340 ? 1 : 0, 2, 0])}</div></div>`).join("")],
  ["And one Long Con", "Check your phone: that secret goal lasts all night. Good luck. Be awful.", "Last thing. Your phone has a long con, and it lasts all night. Good luck!", () => `<div class="phone up" style="left:315px;top:0;transform:rotate(-4deg)"><div style="background:var(--gold)">THE LONG CON<br><br>Shh.</div></div>`],
];
const demoAv = (l) => l.map((a, i) => `<div class="pop" style="left:${120 + i * 200}px;top:60px;width:160px;animation-delay:${i * .15}s">${avatar(a)}</div>`).join("");
const ROUNDS = { 1: ["Every Crook for Themselves", "Everyone has their own secret hustle.", "Round one. Every crook for themselves."], 2: ["Partners in Crime", "Some hustles are now shared by two people. If yours is, tap who you think your partner is for +200.", "Round two. Some of you have a partner now. Work out who."], 3: ["Something's Off", "Everybody has a hustle. Nobody has the whole story.", "Round three. Something isn't right. Read your note carefully."] };
const TWIST = { mark: (t) => [`Everyone was hunting ${nameOf(t.who)}`, `Plot twist! All of you were hunting ${nameOf(t.who)}.`], mole: (t) => [`${nameOf(t.who)} was the double agent`, `Plot twist! ${nameOf(t.who)} was the double agent.`], paranoia: () => ["Nobody had a hustle", "Plot twist! Nobody had a hustle. You did all that for nothing."] };
const Q = {
  gut: ["Lock in your gut answer!", "Don't think. It shows.", "First instinct, on your phones.", "Pick now, regret later."],
  deal: ["Your notes have arrived. Shield your screens.", "Check your phone. Look innocent.", "Secret notes are out. Nobody react."],
  argue: ["Argue!", "Go on then, convince each other!", "Make your case. Watch your back.", "The floor is open. So are the accusations."],
  mid: ["That was a suspicious amount of eye contact.", "Somebody here is working very hard.", "I've seen honest people. This isn't it.", "Interesting. Very interesting.", "Everyone suddenly has opinions."],
  dark: ["Lights out!", "Blackout! Last chance to switch!"], tie: ["A tie! Nobody scores. Somebody's smiling.", "Dead heat. How convenient."], win: ["The people have spoken.", "And there it is.", "Democracy. Terrible, isn't it?"],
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
  const S = { done: "PULLED IT OFF", fail: "BOTCHED IT", busted: "BUSTED", sealed: "SEALED" };
  return `<div class="file" data-tab="${esc(tab)}"><h3 class="d">${esc(who)}</h3><p>${text ? esc(text) : "This file stays shut until the finale."}</p>${extra || ""}<div style="height:120px"></div><div class="stamp d ${state}" style="animation-delay:1s">${S[state]}${pts ? " +" + pts : ""}</div></div>`;
}
function parade(rows, tab, lead) { // Shows files one at a time, in step with the server clock.
  const per = (V.total - lead) / rows.length, el = V.total - V.left;
  rows.forEach((r, i) => { const at = lead * .6 + i * per - el; if (at < -per) return; later(Math.max(0, at), () => {
    over.innerHTML = fileCard(tab, nameOf(r.pid), r.text, r.state, r.pts, r.mate ? `<div class="mate">Partner: ${esc(nameOf(r.mate))}${r.mateOk ? ". Spotted them! +200" : ""}</div>` : ""); A.sfx("whoosh");
    const rest = V.players.map((p) => p.id).filter((id) => id !== r.pid); row(rest, 930, .5, "", 760, 1800); place(r.pid, 430, 800, 2.1, "", 900);
    later(1000, () => { A.sfx("stamp"); const e = els[r.pid]; if (e && e.x === 430) { e.cls = r.state === "done" ? "joy" : r.state === "sealed" ? "" : "sad"; e.d.className = "pl " + e.cls; } if (r.state === "done") confetti(50, 430, 560); if (per > 2500) say(r.state === "sealed" ? "That one stays sealed. For now." : pick(Q[r.state === "busted" ? "bust" : r.state])); });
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
    say("Scan the code to join. Bring your worst intentions.");
  },
  intro() {
    A.play("show"); const per = V.total / SLIDES.length, el = V.total - V.left; row(all(), 930, .62, "");
    SLIDES.forEach((s, i) => { if ((i + 1) * per < el) return; later(Math.max(0, i * per - el), () => { scene.innerHTML = `<div class="sl"><h1 class="d pop">${s[0]}</h1><p class="up">${s[1]}</p></div><div class="demo">${s[3]()}</div>`; stage.dataset.tone = ["who", "tot", "draft", "verdict", "file", "lone"][i]; A.sfx("whoosh"); say(s[2]); }); });
  },
  round() { A.play("show"); A.sfx("fan"); const r = ROUNDS[V.round]; stage.dataset.tone = ["", "who", "tot", "file"][V.round]; scene.innerHTML = `<div class="big d drop" style="top:120px;font-size:110px;color:var(--gold)">ROUND ${V.round}</div><div class="big d pop" style="top:260px;font-size:118px;line-height:1.05;animation-delay:.4s">${r[0]}</div><div class="big up" style="top:530px;left:360px;width:1200px;font-weight:700;font-size:44px;line-height:1.25;text-shadow:none;animation-delay:.7s">${r[1]}</div>`; row(all(), 930, .85, "joy"); say(r[2]); },
  gut() { const c = V.cur; A.play("show"); stage.dataset.tone = c.show; scene.innerHTML = board(c); A.sfx("whoosh"); say((c.title ? c.title + ". " : "") + c.q); later(6500, () => { if (V.phase === "gut") say(pick(Q.gut)); }); },
  deal() { ready(); A.play("sneak"); say(pick(Q.deal)); onOptions(() => ""); later(700, () => { V.cur.act.forEach((id, i) => { const e = els[id]; if (!e) return; const d = document.createElement("div"); d.className = "fly"; d.style.transform = "translate(80px,860px) rotate(-30deg)"; d.style.transitionDelay = i * .12 + "s"; over.appendChild(d); void d.offsetWidth; d.style.transform = `translate(${e.x - 43}px,${e.y - 130}px) rotate(380deg)`; d.style.opacity = 0; setTimeout(() => A.sfx("pop", i), 800 + i * 120); }); }); },
  argue() { ready(); A.play("sneak"); if (P && P.phase === "deal") say(pick(Q.argue)); later(V.left * .5, () => { if (!V.cur.dark && V.phase === "argue") say(pick(Q.mid)); }); if (V.cur.noBust) over.innerHTML = `<div class="how" style="top:466px;color:var(--gold);left:560px;width:800px">The BUSTED button is out of order. How odd.</div>`; },
  bust() {
    const b = V.cur.bust; A.sfx("siren"); all().forEach((id) => { if (id !== b.by && id !== b.of) hide(id); });
    over.innerHTML = `<div class="sir"></div><div class="bt d">BUSTED!</div><div class="acc">${esc(nameOf(b.by))} says ${esc(nameOf(b.of))}'s hustle is:<p>${esc(b.text)}</p></div><div class="verd d" style="color:${b.ok ? "var(--lime)" : "var(--pink)"}">${b.ok ? "RIGHT!" : "WRONG!"}<small>${b.ok ? `${esc(nameOf(b.by))} +300 · ${esc(nameOf(b.of))} loses 200` : `${esc(nameOf(b.of))} takes 150 from ${esc(nameOf(b.by))}`}</small></div>`;
    place(b.by, 360, 850, 2, "", 990); place(b.of, 1560, 850, 2, "", 990); cast.style.zIndex = 3; over.style.zIndex = 2; say(`${nameOf(b.by)} is calling out ${nameOf(b.of)}!`);
    later(1500, () => A.sfx("drum")); later(2700, () => { A.sfx(b.ok ? "win" : "lose"); const w = b.ok ? b.by : b.of, l = b.ok ? b.of : b.by; els[w].d.className = "pl " + (els[w].cls = "joy"); els[l].d.className = "pl " + (els[l].cls = "sad"); if (b.ok) confetti(90, 360, 500); say(pick(b.ok ? Q.right : Q.wrong)); });
  },
  reveal() {
    ready(); A.play("show"); const c = V.cur, r = c.res; onOptions(() => ""); A.sfx("drum");
    later(1300, () => { scene.querySelectorAll(".op").forEach((e, i) => { const n = c.act.filter((id) => c.picks[id] === i).length; e.className = e.className.replace(" up", "") + (r.win.includes(i) ? " win" : " lose"); e.insertAdjacentHTML("beforeend", `<div class="n d pop">${n}</div>`); }); onOptions((id, o) => (r.win.includes(o) ? "joy" : "")); A.sfx(r.tie ? "lose" : "win"); if (!r.tie) confetti(80); over.innerHTML = `<div class="how pop" style="top:466px;font-size:44px;left:300px;width:1320px;text-shadow:0 5px 0 var(--ink)">${r.why ? esc(r.why) : r.tie ? "It's a tie. Nobody scores!" : `+${r.pts} each`}</div>`; say(r.why ? `It's ${c.opts[r.ans].toLowerCase()}. ${r.why}` : pick(r.tie ? Q.tie : Q.win)); });
  },
  claims() { stage.dataset.tone = "file"; const l = V.cur.claims, two = l.length > 3, w = two ? 800 : 1200; scene.innerHTML = `<div class="big d pop" style="top:80px;font-size:92px">Did that really happen?</div><div class="big" style="top:196px;font-weight:700;font-size:36px;text-shadow:none">These people say they pulled it off. Vote on your phones.</div>` + l.map((k, i) => `<div class="claim pop" style="left:${two ? 130 + (i % 2) * 850 : 360}px;top:${280 + Math.floor(i / (two ? 2 : 1)) * (l.length > 6 ? 105 : 150)}px;width:${w}px;animation-delay:${i * .12}s"><b>${esc(nameOf(k.pid))}</b><p>${esc(k.text)}</p></div>`).join(""); row(all(), 930, .62, ""); A.sfx("ding"); say("Witnesses, did that really happen? Vote now."); },
  expose() {
    stage.dataset.tone = "file"; A.play("sneak"); const c = V.cur, t = c.twist; let lead = 2500;
    if (t) { const w = TWIST[t.kind](t); lead = 5000; scene.innerHTML = `<div class="big d pop" style="top:90px;font-size:60px;color:var(--gold)">PLOT TWIST</div><div class="big d drop" style="top:180px;font-size:104px;line-height:1.05;left:160px;width:1600px">${esc(w[0])}</div>`; A.sfx("out"); say(w[1]); later(lead * .6 + 300, () => (scene.innerHTML = "")); }
    else { scene.innerHTML = `<div class="big d pop" style="top:90px;font-size:96px">Now, the truth.</div>`; say("Now, the truth. Files, please."); later(lead * .6, () => (scene.innerHTML = "")); }
    row(all(), 930, .7, ""); parade(c.expose, "Secret hustle", lead);
  },
  scores() { stage.dataset.tone = "file"; A.play("show"); scene.innerHTML = `<div class="big d pop" style="top:60px;font-size:84px">${V.turn === V.turns ? "Before the finale" : "The Take"}</div>`; columns(V.cur.start); say(pick(Q.scores)); },
  finIntro() { stage.dataset.tone = "file"; A.play("sneak"); A.sfx("fan"); scene.innerHTML = `<div class="big d drop" style="top:90px;font-size:150px;color:var(--gold)">The Sealed Files</div><div class="big up" style="top:290px;left:310px;width:1300px;font-weight:700;font-size:44px;line-height:1.3;text-shadow:none">${V.sealed} hustles were never revealed. Bet your points on what they were. For every wrong bet, the crook pockets 150.</div>` + Array.from({ length: V.sealed }, (_, i) => `<div class="pop" style="position:absolute;left:${960 - V.sealed * 130 + i * 260}px;top:500px;width:220px;height:160px;background:var(--paper);border:8px solid var(--ink);border-radius:12px;transform:rotate(${i % 2 ? 5 : -6}deg);animation-delay:${.5 + i * .25}s"><div class="stamp d sealed" style="font-size:32px;right:12px;bottom:40px;padding:10px 14px;border-width:6px">SEALED</div></div>`).join(""); row(all(), 930, .75, ""); say("Some files stayed sealed. Now you bet on what was in them."); },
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
const finBoard = (f) => `<div class="badge d" style="top:70px"><small>Sealed file ${f.i} of ${f.of}</small>Place your bets</div><div class="big" style="left:560px;width:1140px;top:70px;font-weight:700;font-size:32px;line-height:1.2;text-shadow:none">Turn ${f.turn}: “${esc(f.q)}”</div><div class="big d" style="left:560px;width:1140px;top:170px;font-size:58px;line-height:1.05">What was ${esc(nameOf(f.pid))}'s hustle?</div>` + f.opts.map((o, i) => `<div class="fo up" style="top:${290 + i * 132}px;animation-delay:${i * .12}s">${box(esc(o))}</div>`).join("");
function ready() { const c = V.cur; stage.dataset.tone = c.show; if (!scene.querySelector(".op") || !scene.querySelector(".q") || scene.dataset.q !== c.qid) scene.innerHTML = board(c); }

function update() { // Runs on every message, for things that change inside a scene.
  const c = V.cur, ph = V.phase; if (c) scene.dataset.q = c.qid;
  if (ph === "lobby") { const ids = all(), n = ids.length; row(ids, 930, n > 7 ? .82 : 1, "talk", 230, 1860); const need = V.min - n, l = scene.querySelector(".lede"); if (l) l.textContent = !n ? "Everyone is up to something. Join in." : need > 0 ? `${need} more ${need === 1 ? "player" : "players"} to start.` : `${(V.players.find((p) => p.vip) || {}).name || "The first player"} can start the show.`; }
  if (ph === "gut") row(c.act, 750, .85, (id) => (c.in.includes(id) ? "ok" : "talk"));
  const dark = !!(ph === "argue" && c.dark); if (dark && !stage.classList.contains("isdark")) { A.sfx("out"); A.play("dark"); say(pick(Q.dark)); }
  stage.classList.toggle("isdark", dark);
  if (ph === "argue") { if (dark) row(c.act.slice().sort((a, b) => (a < b ? -1 : 1)), 720, 1, "talk"); else onOptions((id) => "talk"); }
  if (ph === "finAsk") row(all().filter((i) => i !== V.fin.pid), 930, .5, (id) => (V.fin.in.includes(id) ? "ok" : ""), 760, 1800);
}

function onState(v) {
  P = V; V = v; got = performance.now();
  const ids = {}; v.players.forEach((p, i) => { ids[p.id] = 1; const e = person(p); if (P && !P.players.some((q) => q.id === p.id)) A.sfx("pop", i); e.d.style.setProperty("--i", i); });
  for (const id in els) if (!ids[id]) { els[id].d.remove(); delete els[id]; }
  if (P && P.cur && v.cur && P.cur.picks && v.cur.picks && v.phase === "argue") for (const id in v.cur.picks) if (P.cur.picks[id] !== undefined && P.cur.picks[id] !== v.cur.picks[id]) A.sfx("hop");
  if (P && P.phase === "gut" && v.phase === "gut" && v.cur.in.length > P.cur.in.length) A.sfx("pop", v.cur.in.length);
  if (P && P.phase === "finAsk" && v.phase === "finAsk" && v.fin.in.length > P.fin.in.length) A.sfx("coin");
  stage.classList.toggle("ispaused", v.paused); if (v.paused) { A.hush(); jobs.forEach(clearTimeout); jobs = []; }
  if (P && P.paused && !v.paused) key = ""; // Restart scene timers after a pause.
  const k = v.phase + ":" + v.n;
  stage.dataset.ph = k;
  if (k !== key) { key = k; jobs.forEach(clearTimeout); jobs = []; over.innerHTML = ""; over.style.zIndex = cast.style.zIndex = ""; stage.classList.remove("isdark"); all().forEach((id) => (els[id].cls = "")); if (!v.paused) SC[v.phase](); if (v.phase === "lobby") corner(""); else corner(`Join any time<b class="d">${v.code}</b>`);
    if (v.phase === "gut") { try { const s = JSON.parse(localStorage.sh_seen || "[]"); s.push(v.cur.qid); localStorage.sh_seen = JSON.stringify(s.slice(-300)); } catch (e) {} } }
  if (!v.paused) update();
}
const corner = (h) => ($("#corner").innerHTML = h);
let lastTick = 99;
setInterval(() => { // The big clock.
  const c = $("#clock"), show = V && ["gut", "argue", "claims", "finAsk"].includes(V.phase) && !V.paused; c.className = show ? "on" : ""; if (!show) return;
  const left = Math.max(0, V.left - (performance.now() - got)), s = Math.ceil(left / 1000); c.querySelector("b").textContent = s; c.querySelector(".t1").style.strokeDashoffset = 100 - (100 * left) / V.total;
  if (s <= 8 && V.phase !== "claims") c.className = "on hot"; if (s !== lastTick && s <= 5 && s > 0) A.sfx("tick"); lastTick = s;
}, 100);

// ---------- start up ----------
async function open() {
  let r = null; try { r = JSON.parse(sessionStorage.sh_room || "null"); } catch (e) {}
  if (r) { const i = await fetch("/api/room/" + r.code).then((x) => x.json()).catch(() => ({})); if (!i.ok) r = null; }
  if (!r) { r = await fetch("/api/rooms", { method: "POST" }).then((x) => x.json()); if (!r.code) throw 0; try { sessionStorage.sh_room = JSON.stringify(r); } catch (e) {} }
  room = r; let seen = []; try { seen = JSON.parse(localStorage.sh_seen || "[]"); } catch (e) {}
  net = connect(`/ws/${r.code}?role=tv&key=${r.key}`, { hello: () => ({ t: "seen", ids: seen }), onState, onError: () => { try { sessionStorage.removeItem("sh_room"); } catch (e) {} location.reload(); } });
}
const boot = () => open().catch(() => { corner("Can't reach the server. Trying again."); setTimeout(boot, 3000); });
$("#gate").onclick = () => { $("#gate").remove(); A.unlock(); boot(); if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(() => {}); };
$("#gate").focus();
let mt; addEventListener("mousemove", () => { stage.classList.add("mouse"); clearTimeout(mt); mt = setTimeout(() => stage.classList.remove("mouse"), 2500); });
const tog = (k) => { if (k === "full") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; } A.setOn(k, !A.isOn(k)); $(`#ctl [data-k=${k}]`).className = A.isOn(k) ? "" : "no"; };
$("#ctl").onclick = (e) => { const k = e.target.dataset.k; if (k) tog(k); };
addEventListener("keydown", (e) => { const k = { m: "music", v: "voice", f: "full" }[e.key]; if (k && !$("#gate")) tog(k); });
