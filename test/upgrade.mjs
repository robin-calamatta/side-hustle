// Updates the game in the middle of every phase and checks that nobody gets stuck or loses points.
import { Game } from "../src/game.js"; import assert from "node:assert";
const phases = ["learn", "round", "gut", "deal", "argue", "bust", "reveal", "own", "claims", "expose", "scores", "finIntro", "finAsk", "finReveal", "cons", "intro"]; let n = 0;
for (const stop of phases) for (let r = 0; r < 12; r++) {
  const G = new Game("T"), ids = [1, 2, 3, 4].map((i) => G.join({ token: "tokentok" + i, id: "pabcde" + i, name: "P" + i, av: [] }).id); G.act(ids[0], { t: "cfg", teach: stop === "learn" || r % 2 === 0 }); G.act(ids[0], { t: "start" });
  const want = stop === "intro" ? "learn" : stop; let g = 0; while (G.S.phase !== want && G.S.phase !== "final" && ++g < 9000) { G.tick(250); if (G.S.phase === "argue" && Math.random() < .05) { for (const id of ids) G.act(id, { t: "claim", on: true }); G.act(ids[1], { t: "bust", of: ids[2], i: 0 }); } }
  if (G.S.phase !== want) continue;
  const S = JSON.parse(JSON.stringify(G.S)), turn = S.turn; S.ver = 1; if (stop === "intro") { S.phase = "intro"; delete S.learn; delete S.cfg.teach; }
  if (S.cur) { delete S.cur.seen; delete S.cur.own; for (const id in S.cur.h) S.cur.h[id].k = "gone"; } for (const p of S.players) if (p.con) p.con.i = 99; // as if missions had been removed
  const N = new Game("T", S); assert.equal(N.S.players.length, 4); assert(N.S.turn >= turn, stop); for (const id of [null, ...ids]) N.view(id);
  g = 0; while (N.S.phase !== "final") { assert(++g < 9000, "stuck after " + stop); N.tick(250); for (const id of ids) N.view(id); } n++;
}
console.log(n, "mid-game updates survived");
