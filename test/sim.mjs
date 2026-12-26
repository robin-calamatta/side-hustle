// Plays hundreds of whole games with random humans and bots, and checks nothing breaks or leaks.
import { Game } from "../src/game.js";
import { KINDS } from "../src/hustles.js";
import assert from "node:assert";
const R = (n) => Math.floor(Math.random() * n), seen = {}, done = {}; let turns = 0, time = 0, games = 0, bustN = 0, bustOk = 0;
for (let g = 0; g < 400; g++) {
  const G = new Game("TEST"), humans = 1 + R(9), H = [];
  for (let i = 0; i < humans; i++) H.push(G.join({ token: "t" + i, id: "p" + i, name: "P" + i, av: [1, 2, 3, 4, 5] }).id);
  while (G.S.players.length < 3) G.act(H[0], { t: "bot" });
  G.act(H[0], { t: "cfg", len: ["quick", "standard", "epic"][g % 3], holiday: g % 2 === 0, spoken: g % 5 !== 0, teach: g % 2 === 1 });
  assert(G.act(H[0], { t: "start" })); let guard = 0, last = "";
  while (G.S.phase !== "final") {
    assert(++guard < 20000, "stuck in " + G.S.phase);
    G.tick(500); time += .5;
    const S = G.S, c = S.cur;
    if (S.phase !== last) { if (S.phase === "expose") { turns++; for (const r of c.expose) assert(c.twist || r.state === "sealed" || r.why, "no reason for " + r.text); for (const id of c.act) { const h = c.h[id], k = h.spoken ? "spoken" : h.k; seen[k] = (seen[k] || 0) + 1; if (h.ok) done[k] = (done[k] || 0) + 1; } for (const b of c.busts) { bustN++; bustOk += b.ok; } } last = S.phase; }
    for (const id of H) {
      if (Math.random() < .7) continue;
      const v = G.view(id);
      assert(!/undefined|NaN|\{T\}|\{W\}|\{P\}/.test(JSON.stringify(v)));
      const tv = JSON.stringify(G.view(null));
      if (["deal", "argue"].includes(S.phase)) { assert(!tv.includes(c.h[id] ? c.h[id].text : "@@")); assert(!("right" in v.cur)); }
      if (S.phase === "argue" && v.cur.dark) assert(!v.cur.picks);
      if (S.phase === "gut") assert(!v.cur.picks);
      const o = c ? R(c.opts.length) : 0, of = H[R(H.length)];
      G.act(id, [{ t: "pick", o }, { t: "claim", on: true }, { t: "learn", v: R(3) }, { t: "seen" }, { t: "mate", of }, { t: "vote", of, yes: R(2) === 1 }, { t: "bet", o: R(4), amt: R(2000) }, R(12) ? { t: "x" } : { t: "bust", of, i: R(4) }][R(8)]);
      if (Math.random() < .001 && H.indexOf(id) > 0) { G.leave(id); } else if (Math.random() < .01) G.join({ token: "t" + H.indexOf(id), id, name: "z", av: [] });
    }
    if (Math.random() < .002 && S.phase === "argue") { const s = JSON.parse(JSON.stringify(G.S)); G.S = s; }
  }
  for (const p of G.S.players) assert(Number.isInteger(p.score) && p.score >= 0, p.score);
  games++;
}
console.log({ games, turns, avgMinutes: +(time / games / 60).toFixed(1), bustRight: (bustOk / bustN).toFixed(2) });
console.log(Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n} (${Math.round(100 * (done[k] || 0) / n)}%)`).join("  "));
console.log("never dealt:", Object.keys(KINDS).filter((k) => !seen[k]));
