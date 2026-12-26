import { avatar, randomAv, PARTS, PART_NAMES } from "./avatar.js";
import { connect } from "./net.js";
import { isApp, label } from "./install.js";
import { VER } from "./ver.js";

const $ = (s) => document.querySelector(s), app = $("#app"), sheet = $("#sheet");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => (n % 36).toString(36)).join("");
const OPC = ["#ffb91d", "#ff8db0", "#5cc3ea", "#9ccb3b", "#f4824a", "#c9a5f0"], params = new URLSearchParams(location.search);
const buzz = (p) => { if (navigator.vibrate) navigator.vibrate(p); };
const standalone = isApp;

// ---------- who you are (kept on this phone) ----------
let me; try { me = JSON.parse(localStorage.sh_me); } catch { me = null; }
if (!me) {
  me = { token: rid() + rid(), id: "p" + rid(), name: "", av: randomAv(), crew: [], stats: { games: 0, wins: 0, best: 0 } };
  try { const c = JSON.parse(params.get("me")); if (c) { me.name = String(c.n).slice(0, 12); me.av = c.a.map(Number); if (/^p[a-z0-9]{6,20}$/.test(c.i)) me.id = c.i; } } catch {}
}
const save = () => { try { localStorage.sh_me = JSON.stringify(me); } catch {} $("#mf").href = "/app.webmanifest?me=" + encodeURIComponent(JSON.stringify({ n: me.name, a: me.av, i: me.id })); };
save();

let V = null, net = null, code = null, key = "", got = 0, ui = {}, page = "home", rooms = [], online = true, counted = "";
let tt; const toast = (t) => { const e = $("#toast"); e.textContent = t; e.className = "on"; clearTimeout(tt); tt = setTimeout(() => (e.className = ""), 2800); };
const openSheet = (h) => { sheet.innerHTML = `<div>${h}</div>`; sheet.className = "on"; }, closeSheet = () => { if (sheet.className) { sheet.className = ""; sheet.innerHTML = ""; } stopCam(); ui.bust = null; ui.sheet = null; };

// ---------- before the game ----------
function draw(fresh) {
  document.body.className = ""; $("#bar i").style.transform = "scaleX(0)"; const install = standalone ? "" : `<button class="btn p sm" data-install>${label()}</button>`;
  if (page === "who") app.innerHTML = `<div class="top"><button class="mn" data-a="home" aria-label="Back">←</button><span>${code ? "Joining " + code : "Your player"}</span></div><div class="me">${avatar(me.av)}</div><input id="name" maxlength="12" placeholder="Your name" autocomplete="off" enterkeyhint="done" value="${esc(me.name)}"><div class="parts">${PART_NAMES.map((n, i) => `<div class="part"><button data-a="part" data-i="${i}" data-d="-1" aria-label="Previous ${n}">←</button><span>${n}</span><button data-a="part" data-i="${i}" data-d="1" aria-label="Next ${n}">→</button></div>`).join("")}</div><div class="two"><button class="btn p" data-a="rand">Shuffle</button><button class="btn g" data-a="go">${code ? "Join" : "Save"}</button></div>`;
  else app.innerHTML = `<div class="logo d">SIDE<br><em>HUSTLE</em></div>${rooms.map((r) => `<button class="room" data-a="room" data-c="${esc(r.code)}"><i></i><span>${me.room && me.room.code === r.code ? "Get back in" : esc(r.host || "A friend") + " is hosting"}</span><b>Join</b></button>`).join("")}<input id="code" class="code" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" enterkeyhint="go"><div class="two"><button class="btn" data-a="scan">Scan code</button><button class="btn r" data-a="code">Join</button></div><button class="room" style="background:var(--plum);box-shadow:0 6px 0 #180a1c" data-a="who"><span style="width:44px">${avatar(me.av)}</span><span>${esc(me.name || "Make your player")}</span><b style="font:700 16px Familjen">Edit</b></button><button class="btn p sm" data-a="rules">How to play</button>${me.stats.games ? `<div class="card c"><b>${me.stats.games}</b> ${me.stats.games === 1 ? "game" : "games"} · <b>${me.stats.wins}</b> ${me.stats.wins === 1 ? "win" : "wins"} · best score <b>${me.stats.best}</b></div>` : ""}${install}${innerWidth > 760 ? `<a class="btn p sm host" href="/tv">Host a game on this screen</a>` : `<p class="c mut">Hosting? Open <b>${esc(location.host)}/tv</b> on the big screen.</p>`}`;
  app.classList.toggle("in", !!fresh);
}
async function look() { // Any rooms with people you've played with?
  if (V || page !== "home" || document.hidden || !(me.crew.length || me.room)) return;
  try { const r = await (await fetch("/api/live", { method: "POST", body: JSON.stringify({ crew: [me.id, ...me.crew].slice(0, 60) }) })).json(); let l = r.rooms;
    if (me.room && Date.now() - me.room.at < 3 * 3600e3 && !l.some((x) => x.code === me.room.code)) { const i = await (await fetch("/api/room/" + me.room.code)).json(); if (i.ok && i.seats) l = [{ code: me.room.code, host: "" }, ...l]; }
    if (JSON.stringify(l) !== JSON.stringify(rooms) && !V && page === "home" && !($("#code") && $("#code").value)) { rooms = l; draw(); } } catch {}
}
setInterval(look, 6000); document.addEventListener("visibilitychange", look);

function goTo(p) { page = p; draw(true); scrollTo(0, 0); }
async function tryCode(c) {
  c = String(c || "").toUpperCase().replace(/[^A-Z]/g, ""); if (c.length !== 4) return toast("Codes are four letters. Look at the TV.");
  let ok = false; try { ok = (await (await fetch("/api/room/" + c)).json()).ok; } catch { return toast("Can't reach the game. Check your Wi-Fi."); }
  if (!ok) { code = null; if (page !== "home") goTo("home"); return toast(`No room called ${c}. Check the TV.`); }
  code = c; if (me.name && (ui.fast || (me.room && me.room.code === c && Date.now() - me.room.at < 6 * 3600e3))) join(); else goTo("who"); ui.fast = false;
}
function join() {
  history.replaceState(null, "", "/play?r=" + code); if (net) net.close(); online = true;
  net = connect("/ws/" + code, { hello: () => ({ t: "join", token: me.token, id: me.id, name: me.name, av: me.av }), onStatus: (o) => { online = o; document.body.classList.toggle("offline", !o); }, onState,
    onError: (e) => { leave(); toast({ full: "That room is full.", noroom: "That room has closed.", kicked: "The host removed you." }[e] || "Something went wrong."); } });
  if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && V && navigator.wakeLock) navigator.wakeLock.request("screen").catch(() => {}); });
function leave() { document.body.classList.remove("offline"); if (net) net.close(); net = null; V = null; code = null; key = ""; closeSheet(); history.replaceState(null, "", "/play"); goTo("home"); }

// ---------- in the game ----------
const P = (id) => V.players.find((p) => p.id === id) || { name: "Someone", av: [0, 0, 0, 0, 0] };
const send = (m) => net && net.send(m);
const lookUp = (t, s) => `<div class="look">${avatar(P(V.me.id).av)}<h1>${t}</h1>${s ? `<p class="mut">${s}</p>` : ""}</div>`;
const noteEl = () => { const n = V.me.note; if (!n) return ""; if (n.busted) return `<div class="note"><p>You were caught! This mission is over.</p><small>You can still argue, switch and accuse people.</small></div>`; return `<div class="note main ${V.phase === "deal" ? "new" : ""}" data-peek="note"><p>${esc(n.text)}</p><small>${esc(n.tip || "")}</small><small>Worth +${n.pts}${n.mate ? ". A secret partner has this same mission" : ""}</small><div class="cov"><b>Your secret mission</b><span>Press and hold to read it</span></div></div>`; };
const conEl = () => V.me.con ? `<div class="note con" data-peek="con"><p>${esc(V.me.con.text)}</p><small>Lasts the whole game. Worth +${V.me.con.pts}</small><div class="cov"><b>Your long con</b><span>Whole-game mission. Hold to read</span></div></div>` : "";
const optsEl = (tight) => { const c = V.cur, m = V.me.pick; return `<div class="opts ${tight && c.opts.length > 2 ? "t" : ""} ${m !== undefined ? "has" : ""}">${c.opts.map((o, i) => `<button class="opt ${m === i ? "on" : ""}" style="--k:${OPC[i]}" data-a="pick" data-o="${i}" aria-pressed="${m === i}">${esc(o)}</button>`).join("")}</div>`; };
const seg = (k, l) => `<div class="seg">${l.map(([v, t]) => `<button class="${V.cfg[k] === v ? "on" : ""}" data-a="cfg" data-k="${k}" data-v="${v}">${t}</button>`).join("")}</div>`;
const sw = (k, t, s) => `<button class="sw ${V.cfg[k] ? "on" : ""}" role="switch" aria-checked="${!!V.cfg[k]}" data-a="sw" data-k="${k}"><span>${t}<small>${s}</small></span><i></i></button>`;
const rank = () => V.players.filter((p) => p.score > V.me.score).length + 1, ord = (n) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");

const STEP = { gut: 0, deal: 1, argue: 2, reveal: 3, own: 3, claims: 3, expose: 3, scores: 3 };
const steps = () => { const i = STEP[V.phase]; return i === undefined || (V.cur && V.cur.dark) ? "" : `<div class="steps">${["Pick", "Mission", "Argue", "Results"].map((t, n) => `<span class="${n === i ? "now2" : n < i ? "was" : ""}">${t}</span>`).join("")}</div>`; };
const RULES = `<h1>How to play</h1><div class="how3"><p><b>1. Pick</b> an answer to the silly question on the TV.</p><p><b>2. Read</b> your secret mission. Hold the red note.</p><p><b>3. Argue</b> out loud. Get your mission done while you do it. You can switch answers any time.</p><p><b>4. Accuse</b> anyone acting odd. Hit BUSTED and guess their mission: +300 if you're right, −150 if you're wrong.</p><p><b>5. Lights out</b> for the last 8 seconds. Nobody can see who switches.</p><p><b>The game can't hear you.</b> If your mission is something you say or do, tap “I did it” afterwards.</p><p>Missions are worth the most. Most points wins.</p></div>`;
const SC = {
  lobby() {
    const n = V.players.filter((p) => p.on).length, short = V.min - n;
    return `<div class="me">${avatar(P(V.me.id).av)}</div><h1>You're in, ${esc(P(V.me.id).name)}!</h1><button class="btn p sm" data-a="edit">Change my look</button>` + (V.me.vip ? `<button class="btn g" data-a="send" data-t="start" ${short > 0 ? "disabled" : ""}>${short > 0 ? `Waiting for ${short} more` : "Start the show"}</button><div class="card"><h2>You're running the show</h2>${seg("len", [["quick", "Quick, 13 min"], ["standard", "Full, 20 min"], ["epic", "Epic, 28 min"]])}${seg("argue", [[40, "40s to argue"], [60, "60s"], [90, "90s"]])}${sw("teach", "Practice round first", "Two minutes. Best way to learn it.")}${sw("holiday", "Holiday pack", "Mixes in Christmas questions")}${sw("spoken", "Out-loud missions", "Like “Get Sam to say gravy.” Turn off if you can't hear each other.")}</div><div class="card"><h2>Players (${n} of 10)</h2><div class="chips">${V.players.map((p) => `<button class="chip" ${p.id === V.me.id ? "disabled" : `data-a="kick" data-p="${p.id}"`}>${esc(p.name)}${p.on ? "" : " (away)"}${p.id === V.me.id ? "" : " ×"}</button>`).join("")}<button class="chip on" data-a="send" data-t="bot">+ Add a bot</button></div><p class="mut" style="font-size:15px;margin-top:10px">It's a talking game. Bots fill seats, but they can't argue back, so play with real people.</p></div>` : `<p class="c mut">${esc((V.players.find((p) => p.vip) || {}).name || "The host")} starts the show. ${n} in so far.</p>`);
  },
  learn() {
    const L = V.learn, d = V.me.learned, wait = V.players.filter((p) => !p.bot && p.on && !L.in.includes(p.id)).map((p) => esc(p.name)), ok = d !== null, sk = V.me.vip ? `<button class="btn p sm" data-a="send" data-t="nolearn">Skip the practice</button>` : "", w = ok ? `<p class="c mut">${wait.length ? "Waiting for " + wait.join(", ") : "Everyone's ready!"}</p>` : "", top = `<p class="c lab">Practice, step ${L.i + 1} of ${L.of}</p>`, go = (t) => (ok ? "" : `<button class="btn g" data-a="learn" data-v="1">${t}</button>`);
    if (L.k === "goal") return top + `<h1>How it works</h1><div class="card how3"><p><b>1.</b> You get a <b>secret mission</b> on this phone.</p><p><b>2.</b> Everyone argues about a silly question on the TV.</p><p><b>3.</b> Do your mission <b>out loud</b> without anyone working out what it is.</p></div>` + go("Got it") + w + sk;
    if (L.k === "pick" || L.k === "switch") return top + `<h1 class="l">${L.k === "pick" ? esc(L.q) : "Convince someone out loud, then switch"}</h1><div class="opts">${L.opts.map((o, i) => `<button class="opt ${L.picks[V.me.id] === i ? "on" : ""}" style="--k:${OPC[i]}" data-a="learn" data-v="${i}">${esc(o)}</button>`).join("")}</div>` + (ok ? w : `<p class="c mut">${L.k === "pick" ? "Tap one. Watch your character on the TV." : "You can switch any time in the real game. Tap the other answer."}</p>`) + sk;
    if (L.k === "note") return top + `<h1>Your secret mission</h1><div class="note main new" data-peek="note"><p>Get someone to change their answer.</p><small>Talk them into it. Out loud!</small><div class="cov"><b>Your secret mission</b><span>Press and hold to read it</span></div></div><p class="c">${ok ? "That's it. Let go and it hides again." : "Press and hold the red note. Let go to hide it."}</p>` + w + sk;
    if (L.k === "bust") return top + (ok ? `<h1 class="l">${d === L.right ? "You got him!" : "Not quite"}</h1><div class="card c"><p>His mission was:<br><b>${esc(L.guess[L.right])}</b></p></div><p class="c mut">In the real game, a right guess is +300. A wrong one costs you 150.</p>` + w : ui.lb ? `<h1 class="l">What is the host's secret mission?</h1><div class="opts">${L.guess.map((o, i) => `<button class="opt" style="--k:var(--paper);font:700 21px/1.2 Kalam;text-align:left" data-a="learn" data-v="${i}">${esc(o)}</button>`).join("")}</div>` : `<h1 class="l">Listen to the host on the TV. He's up to something.</h1><button class="busted" data-a="lb">BUSTED!</button><p class="c mut">Tap when you think you know what he's trying to do.</p>`) + sk;
    return top + `<h1>How you score</h1><div class="card how3"><p><b>+150 to 500</b> Finish your secret mission</p><p><b>+300</b> Work out someone else's mission</p><p><b>+100</b> Be on the most popular answer</p><p><b>−150</b> Accuse someone and get it wrong</p></div>` + go("Let's play") + w;
  },
  round: () => lookUp("Round " + V.round, "Look at the TV") + conEl(),
  gut: () => `<h1 class="l">${esc(V.cur.q)}</h1>` + optsEl() + (V.me.pick !== undefined ? `<p class="c mut">Got it. You can still change your mind.</p>` : `<p class="c mut">No right answer needed. Go with your gut.</p>`),
  deal: () => `<h1>Read your secret mission</h1>` + noteEl() + `<p class="c">${V.me.note && V.me.note.seen ? "Got it? Act natural. The arguing starts in a moment." : "Press and hold the red note. Don't let anyone see."}</p>`,
  argue() {
    const c = V.cur, m = V.me, n = m.note;
    if (c.dark) return `<div class="dk">LIGHTS OUT</div><p class="c">Last 8 seconds. Switch now if you want. Nobody can see.</p>` + optsEl() + noteEl();
    return `<p class="c now">Argue out loud, and get your mission done!</p>` + noteEl() + (n && n.spoken && !n.busted ? `<button class="btn sm ${n.claimed ? "g" : ""}" data-a="claim">${n.claimed ? "Marked as done. The room will vote" : "I did it!"}</button><p class="c lab">${n.claimed ? "Tapped by mistake? Tap it again." : "The game can't hear you. Tap this once you've done it."}</p>` : n && n.now !== null && !n.busted ? `<div class="trk ${n.now ? "yes" : ""}"><b>${n.now ? (n.keep ? "So far, so good" : "Done, if it stays like this") : n.keep ? "Broken" : "Not done yet"}</b><span>The game tracks this one for you</span></div>` : "") + `<p class="c lab">Your answer. Tap to switch.</p>` + optsEl(true) +
      (c.noBust ? `<button class="busted" disabled>Out of order</button>` : `<button class="busted" data-a="bust" ${m.bustUsed ? "disabled" : ""}>${m.bustUsed ? "Accusation used" : "BUSTED!"}</button><p class="c lab">${m.bustUsed ? "You get one a turn." : "Someone acting odd? Guess their secret mission."}</p>`) +
      (n && n.mate && !n.busted ? `<div class="card"><h2 class="c">Who has the same mission as you? +200</h2><div class="chips">${c.act.filter((i) => i !== m.id).map((i) => `<button class="chip ${m.guess === i ? "on" : ""}" data-a="mate" data-p="${i}">${esc(P(i).name)}</button>`).join("")}</div></div>` : "") + conEl();
  },
  bust() {
    const b = V.cur.bust, me_ = V.me.id, by = esc(P(b.by).name), of = esc(P(b.of).name);
    if (!ui.late) return b.of === me_ ? `<div class="look">${avatar(P(me_).av)}<h1 style="color:var(--pink)">${by} is accusing YOU</h1><p>They think your mission is:</p><div class="note"><p>${esc(b.text)}</p></div></div>` : `<div class="look">${avatar(P(b.of).av)}<h1>${b.by === me_ ? `You accuse ${of}` : `${by} accuses ${of}`}</h1><div class="note"><p>${esc(b.text)}</p></div></div>`;
    const good = b.of === me_ ? !b.ok : b.by === me_ ? b.ok : null; return `<div class="look">${avatar(P(b.of).av)}<h1 style="font-size:40px;color:${good === null ? "var(--cream)" : good ? "var(--lime)" : "var(--pink)"}">${b.by === me_ ? (b.ok ? "You were right! +300" : "Wrong. −150") : b.of === me_ ? (b.ok ? "You got caught. −200" : "They were wrong! +150") : b.ok ? `${of} was caught` : `${by} got it wrong`}</h1></div>`;
  },
  reveal() { const r = V.cur.res, w = r.win.includes(V.me.pick); return lookUp(w ? "+" + r.pts : r.tie ? "It's a tie" : "Nothing", w ? "You picked the most popular answer." : "But did your secret mission work?"); },
  own: () => V.me.note && V.me.note.ask ? `<h1>Did you do it?</h1><div class="note"><p>${esc(V.me.note.text)}</p></div><button class="btn g" data-a="own" data-y="1">Yes, I did it</button><button class="btn p" data-a="own" data-y="0">No, I didn't</button><p class="c mut">The room votes next, so be honest. Or convincing.</p>` : lookUp("One moment", "Checking on the out-loud missions."),
  claims() { const l = V.cur.claims.filter((k) => k.pid !== V.me.id); return l.length ? `<h1>Did it happen?</h1>` + l.map((k) => { const v = V.me.votes[k.pid]; return `<div class="card"><p><b>${esc(P(k.pid).name)}:</b> ${esc(k.text)}</p><div class="two" style="margin-top:12px"><button class="btn sm ${v === true ? "g" : "p"}" data-a="vote" data-p="${k.pid}" data-y="1">Yes, it did</button><button class="btn sm ${v === false ? "r" : "p"}" data-a="vote" data-p="${k.pid}" data-y="0">Nope</button></div></div>`; }).join("") : lookUp("You're on trial", "The others are voting on whether you really did it."); },
  expose: () => lookUp("Mission results", "Look at the TV"),
  scores() { const g = V.me.gain || 0; return `<div class="look"><p>This turn</p><div class="big">${g ? "+" + g : "0"}</div><h1 class="l">You're ${ord(rank())} with ${V.me.score}</h1></div>` + (V.newCon ? `<p class="c now">New! A bonus mission that lasts the whole game:</p>` : "") + conEl(); },
  finIntro: () => lookUp("The Sealed Files", "Some missions were kept secret. Guess them for points."),
  finAsk() {
    const f = V.fin, m = V.me; if (m.sealed) return lookUp("Keep a straight face", "This one's yours: “" + esc(m.secret) + "” You take 150 for everyone who gets it wrong.");
    if (m.bet) return lookUp(`${m.bet.amt} points down`, "On: “" + esc(f.opts[m.bet.o]) + "”"); const half = Math.max(100, Math.floor(m.score / 200) * 100), top = Math.max(300, m.score), am = [...new Set([100, 300, half, top])].filter((a) => a <= top).sort((a, b) => a - b); if (!am.includes(ui.amt)) ui.amt = am[Math.min(1, am.length - 1)];
    return `<h1 class="l">What was ${esc(P(f.pid).name)}'s secret mission in turn ${f.turn}?</h1><div class="opts">${f.opts.map((o, i) => `<button class="opt ${ui.o === i ? "on" : ""}" style="--k:var(--paper);font:700 19px/1.2 Kalam;text-align:left" data-a="fo" data-o="${i}">${esc(o)}</button>`).join("")}</div><div class="chips">${am.map((a) => `<button class="chip ${ui.amt === a ? "on" : ""}" data-a="amt" data-n="${a}">${a === top && a > 300 ? "All in: " : ""}${a}</button>`).join("")}</div><button class="btn r" data-a="bet" ${ui.o === undefined ? "disabled" : ""}>Bet ${ui.amt}</button>`;
  },
  finReveal() { const g = V.fin.gains[V.me.id] || 0; return ui.late ? `<div class="look"><div class="big" style="color:${g < 0 ? "var(--pink)" : "var(--gold)"}">${g > 0 ? "+" : ""}${g}</div><h1 class="l">${V.me.sealed ? "Your secret's out" : g > 0 ? "You saw right through them" : g < 0 ? "They fooled you" : "No bet, no pain"}</h1></div>` : lookUp("Look at the TV"); },
  cons: () => lookUp("The Long Cons", "Who was up to what, all night?"),
  final() { const r = rank(); return `<div class="look">${avatar(P(V.me.id).av)}<h1 style="font-size:44px">${r === 1 ? "You won!" : "You came " + ord(r)}</h1><p>${V.me.score} points</p></div>` + (V.me.vip ? `<button class="btn g" data-a="send" data-t="again">Play again</button>` : `<p class="c mut">Stay here for another game.</p>`) + (standalone ? "" : `<button class="btn p sm" data-install>${label()}</button>`); },
};

function onState(v) {
  if (v.ver && v.ver !== VER && sessionStorage.sh_ver !== String(v.ver)) { sessionStorage.sh_ver = v.ver; me.room = { code: v.code, at: Date.now() }; save(); location.replace("/play?r=" + v.code); return; } // The game was updated: fetch the new screens.
  const old = V; V = v; got = performance.now(); if (!v.me) return; const k = v.phase + v.n + (v.cur && v.cur.dark ? "d" : ""), fresh = k !== key; key = k;
  const crew = v.players.filter((p) => !p.bot && p.id !== me.id).map((p) => p.id); me.crew = [...new Set([...crew, ...me.crew])].slice(0, 50); if (v.me.id !== me.id) me.id = v.me.id;
  if (fresh) {
    me.room = { code: v.code, at: Date.now() };
    if (sheet.className) closeSheet(); ui.o = undefined; ui.late = false; document.body.dataset.peek = "";
    if (v.phase === "deal") buzz([80, 60, 80]); if (v.phase === "gut") buzz(40); if (v.phase === "bust") buzz(v.cur.bust.of === v.me.id ? [300, 100, 300] : 120); if (v.cur && v.cur.dark) buzz([40, 40, 40, 40, 200]);
    ui.lb = false; if (v.phase === "bust") setTimeout(() => { if (key === k) { ui.late = true; show(true); } }, Math.max(0, 4500 - (v.total - v.left)));
    if (v.phase === "finReveal") setTimeout(() => { if (key === k) { ui.late = true; show(true); } }, 4200);
    if (v.phase === "final" && old && old.phase === "cons") { const s = me.stats; s.games++; if (rank() === 1) s.wins++; s.best = Math.max(s.best, v.me.score); }
    save();
  }
  show(fresh);
}
function show(fresh) {
  const p = P(V.me.id), y = scrollY; document.body.classList.toggle("isdark", !!(V.cur && V.cur.dark));
  const waiting = V.cur && !V.me.inTurn && !["scores"].includes(V.phase);
  app.innerHTML = `<div class="top">${avatar(p.av)}<span>${esc(p.name)}</span><span class="sc">${V.phase === "lobby" ? V.code : V.phase === "bust" && !ui.late ? "" : V.me.score}</span><button class="mn" data-a="menu" aria-label="Menu">≡</button></div>` + steps() + (V.hold ? lookUp("Hang on", "Waiting for " + V.hold.map(esc).join(", ") + " to come back.") + (V.me.vip ? `<button class="btn g" data-a="send" data-t="pause">Carry on without them</button>` : "") : V.paused ? lookUp("Paused", V.me.vip ? "Everyone's waiting on you." : "Snack break.") + (V.me.vip ? `<button class="btn g" data-a="send" data-t="pause">Carry on</button>` : "") : waiting ? lookUp("Sit tight", "You'll be dealt in on the next turn.") : SC[V.phase]());
  app.classList.toggle("in", fresh); if (fresh) scrollTo(0, 0); else scrollTo(0, y);
}
setInterval(() => { const b = $("#bar"), on = V && V.total && !V.paused && ["gut", "deal", "argue", "own", "claims", "finAsk"].includes(V.phase), l = on ? Math.max(0, V.left - (performance.now() - got)) : 0; b.firstChild.style.transform = `scaleX(${on ? l / V.total : 0})`; b.className = l < 8000 ? "hot" : ""; }, 100);

function bustSheet() {
  const b = ui.bust, l = V.me.sus || [], t = l.find((s) => s.id === b.of); const live = l.filter((s) => !s.busted); if (!live.length) { closeSheet(); return toast("Everyone's been busted already."); }
  openSheet(t ? `<h1 class="l">What is ${esc(P(t.id).name)}'s secret mission?</h1><p class="c mut">One of these is real. Which fits how they're acting?</p>${t.opts.map((o, i) => `<button class="ch ${b.i === i ? "on" : ""}" data-a="bi" data-i="${i}">${esc(o)}</button>`).join("")}<button class="busted" data-a="bgo" ${b.i === undefined ? "disabled" : ""}>Accuse ${esc(P(t.id).name)}</button><p class="c mut">Right: +300. Wrong: they take 150 from you.</p><button class="btn p sm" data-a="bback">Someone else</button>` : `<h1>Who are you accusing?</h1><div class="pp">${live.map((s) => `<button data-a="bof" data-p="${s.id}">${avatar(P(s.id).av)}${esc(P(s.id).name)}</button>`).join("")}</div><p class="c mut">You can look at the choices for free. You get one accusation a turn.</p><button class="btn p sm" data-a="close">Never mind</button>`);
}

// ---------- scanning ----------
let cam = null, scanning = 0;
function stopCam() { scanning = 0; if (cam) cam.getTracks().forEach((t) => t.stop()); cam = null; }
async function scan() {
  if (!navigator.mediaDevices) return toast("Point your normal camera app at the TV instead.");
  openSheet(`<h1>Point at the TV</h1><video playsinline muted></video><button class="btn p sm" data-a="close">Cancel</button>`); const me_ = (scanning = Date.now());
  try {
    cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); if (scanning !== me_) return stopCam();
    const v = sheet.querySelector("video"); v.srcObject = cam; await v.play();
    if (!window.jsQR) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/vendor/jsQR.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    while (scanning === me_) { if (v.videoWidth) { const k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; g.drawImage(v, 0, 0, c.width, c.height); const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height), m = r && r.data.match(/[?&]r=([A-Za-z]{4})/); if (m) { buzz(60); closeSheet(); ui.fast = true; tryCode(m[1]); return; } } await new Promise((r) => setTimeout(r, 160)); }
  } catch { closeSheet(); toast("Couldn't open the camera. Type the code instead."); }
}

// ---------- taps ----------
const ACT = {
  own: (d) => send({ t: "claim", on: d.y === "1" }),
  learn: (d) => { buzz(20); send({ t: "learn", v: +d.v }); }, lb: () => { ui.lb = true; show(true); }, rules: () => openSheet(RULES + `<button class="btn" data-a="close">Got it</button>`),
  home: () => { if (V) return; code = null; history.replaceState(null, "", "/play"); goTo("home"); look(); }, who: () => goTo("who"),
  part: (d) => { const i = +d.i, n = PARTS[i]; me.av = me.av.slice(); me.av[i] = (me.av[i] + +d.d + n) % n; $(".me").innerHTML = avatar(me.av); }, rand: () => { me.av = randomAv(); $(".me").innerHTML = avatar(me.av); },
  go: () => { me.name = $("#name").value.trim().slice(0, 12); if (!me.name) { $("#name").focus(); return toast("You need a name. A fake one is fine."); } save(); if (V) { send({ t: "me", name: me.name, av: me.av }); page = "home"; key = ""; show(true); } else if (code) join(); else goTo("home"); },
  room: (d) => { ui.fast = true; tryCode(d.c); }, code: () => tryCode($("#code").value), scan, close: closeSheet, edit: () => goTo("who"),
  send: (d) => { closeSheet(); send({ t: d.t }); }, kick: (d) => send({ t: "kick", of: d.p }), cfg: (d) => send({ t: "cfg", [d.k]: d.k === "argue" ? +d.v : d.v }), sw: (d) => send({ t: "cfg", [d.k]: !V.cfg[d.k] }),
  pick: (d) => { V.me.pick = +d.o; buzz(20); show(); send({ t: "pick", o: +d.o }); }, claim: () => send({ t: "claim", on: !V.me.note.claimed }), mate: (d) => send({ t: "mate", of: d.p }), vote: (d) => { V.me.votes[d.p] = d.y === "1"; show(); send({ t: "vote", of: d.p, yes: d.y === "1" }); },
  bust: () => { ui.bust = {}; bustSheet(); }, bof: (d) => { ui.bust = { of: d.p }; bustSheet(); }, bback: () => { ui.bust = {}; bustSheet(); }, bi: (d) => { ui.bust.i = +d.i; bustSheet(); }, bgo: () => { const b = ui.bust; closeSheet(); send({ t: "bust", of: b.of, i: b.i }); },
  fo: (d) => { ui.o = +d.o; show(); }, amt: (d) => { ui.amt = +d.n; show(); }, bet: () => send({ t: "bet", o: ui.o, amt: ui.amt }),
  menu: () => { const on = !["lobby", "final"].includes(V.phase); openSheet(`<h1 class="l">Room ${V.code}</h1><button class="btn g" data-a="rules">How to play</button>${V.me.vip && on ? `<button class="btn" data-a="send" data-t="pause">${V.paused ? "Carry on" : "Pause for everyone"}</button><button class="btn p" data-a="send" data-t="skip">Skip ahead</button><button class="btn p" data-a="send" data-t="end">End game, back to lobby</button>` : ""}<button class="btn r" data-a="leave">Leave the room</button><button class="btn p sm" data-a="close">Close</button>`); }, leave: () => { send({ t: "bye" }); me.room = null; save(); setTimeout(leave, 120); },
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (e.target === sheet) return closeSheet(); if (b && !b.disabled) ACT[b.dataset.a](b.dataset); });
document.addEventListener("pointerdown", (e) => { const n = e.target.closest("[data-peek]"); if (!n) return; document.body.dataset.peek = n.dataset.peek; if (V && n.dataset.peek === "note") { if (V.phase === "learn" && V.me.learned === null) send({ t: "learn", v: 1 }); if (V.phase === "deal" && V.me.note && !V.me.note.seen) send({ t: "seen" }); } });
["pointerup", "pointercancel", "blur"].forEach((t) => addEventListener(t, () => (document.body.dataset.peek = "")));
document.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-peek]")) e.preventDefault(); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "code") tryCode(e.target.value); if (e.key === "Enter" && e.target.id === "name") e.target.blur(); });
document.addEventListener("input", (e) => { if (e.target.id === "name") me.name = e.target.value.trim().slice(0, 12); });

draw(true); look(); if (params.get("r")) tryCode(params.get("r")); else if (me.name && me.room && Date.now() - me.room.at < 20 * 60e3) fetch("/api/room/" + me.room.code).then((r) => r.json()).then((i) => { if (i.ok && i.seats && !V && me.room) tryCode(me.room.code); }).catch(() => {});
