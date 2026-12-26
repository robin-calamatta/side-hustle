// Checks that every mission the game tracks is judged correctly, in situations worked out by hand.
import { Game } from "../src/game.js";
import { KINDS } from "../src/hustles.js";
import assert from "node:assert";
// Four people, three answers. picks = first answers, moves = [who, to, inTheDark], busts = [by, of, right]
function world(first, moves = [], busts = []) {
  const G = new Game("T"); const ids = ["a", "b", "c", "d"]; ids.forEach((id) => G.join({ token: "tok" + id, id: "pppppp" + id, name: id.toUpperCase(), av: [] }));
  const P = ids.map((i) => "pppppp" + i), c = { act: P, opts: ["X", "Y", "Z"], show: "tot", pick: {}, hist: [], busts: busts.map(([b, o, ok]) => ({ by: P[b], of: P[o], ok })) };
  P.forEach((p, i) => (c.pick[p] = first[i])); for (const [w, to, dark] of moves) { c.hist.push([P[w], c.pick[P[w]], to, !!dark]); c.pick[P[w]] = to; } G.S.cur = c; return { x: G.x(P[0]), P };
}
const t = (k, a, want, ...w) => { const { x, P } = world(...w), args = { ...a }; for (const f of ["T", "U"]) if (f in args) args[f] = P[args[f]]; assert.equal(!!KINDS[k].ok(args, x), want, `${k} ${JSON.stringify(a)} ${JSON.stringify(w)}`); done.add(k); };
const done = new Set();
t("swap", { T: 1 }, true, [0, 0, 1, 1], [[1, 2]]); t("swap", { T: 1 }, false, [0, 0, 1, 1], [[2, 0]]);
t("keep", { T: 1 }, true, [0, 0, 1, 1], [[2, 0]]); t("keep", { T: 1 }, false, [0, 0, 1, 1], [[1, 1]]);
t("stir", { N: 2 }, true, [0, 0, 1, 1], [[1, 1], [2, 0]]); t("stir", { N: 2 }, false, [0, 0, 1, 1], [[0, 1], [1, 1]]);
t("tie", {}, true, [0, 0, 1, 1]); t("tie", {}, false, [0, 0, 0, 1]);
t("top", { O: 0 }, true, [0, 0, 1, 2]); t("top", { O: 0 }, false, [0, 0, 1, 1]);
t("sink", { O: 0 }, true, [0, 0, 1, 1]); t("sink", { O: 0 }, false, [0, 0, 0, 1]);
t("empty", { O: 2 }, true, [0, 0, 1, 2], [[3, 1]]); t("empty", { O: 2 }, false, [0, 0, 1, 2]);
t("unite", { T: 1, U: 2 }, true, [0, 0, 1, 1], [[2, 0]]); t("unite", { T: 1, U: 2 }, false, [0, 0, 1, 1]);
t("split", { T: 2, U: 3 }, true, [0, 0, 1, 1], [[2, 0]]); t("split", { T: 2, U: 3 }, false, [0, 0, 1, 1]);
t("recruit", {}, true, [0, 1, 1, 1], [[1, 0]]); t("recruit", {}, false, [0, 1, 1, 1], [[1, 0], [1, 1]]); t("recruit", {}, false, [0, 1, 1, 1], [[0, 1], [1, 0], [1, 1]]);
t("bait", {}, true, [0, 0, 1, 1], [], [[1, 0, false]]); t("bait", {}, false, [0, 0, 1, 1], [], [[1, 2, false]]);
t("trigger", { T: 1 }, true, [0, 0, 1, 1], [], [[1, 2, false]]); t("trigger", { T: 1 }, false, [0, 0, 1, 1], [], [[2, 1, false]]);
t("fidget", { N: 3 }, true, [0, 0, 1, 1], [[0, 1], [0, 2], [0, 0]]); t("fidget", { N: 3 }, false, [0, 0, 1, 1], [[0, 1], [0, 2]]);
t("dark", { T: 1 }, true, [0, 0, 1, 1], [[1, 1, true]]); t("dark", { T: 1 }, false, [0, 0, 1, 1], [[1, 1]]);
t("shadow", { T: 2 }, true, [0, 0, 1, 1], [[0, 1]]); t("shadow", { T: 2 }, false, [0, 0, 1, 1]);
t("repel", { T: 1 }, true, [0, 0, 1, 1], [[1, 1]]); t("repel", { T: 1 }, false, [0, 0, 1, 1], [[0, 1]]);
t("exact", { O: 1, N: 3 }, true, [0, 0, 1, 1], [[1, 1]]); t("exact", { O: 1, N: 3 }, false, [0, 0, 1, 1]);
t("unanimous", {}, true, [0, 0, 0, 1], [[3, 0]]); t("unanimous", {}, false, [0, 0, 0, 1]);
t("rock", {}, true, [0, 0, 1, 1], [[1, 1], [2, 0], [3, 0]]); t("rock", {}, false, [0, 0, 1, 1], [[1, 1], [2, 0]]);
t("peace", {}, true, [0, 0, 1, 1]); t("peace", {}, false, [0, 0, 1, 1], [], [[1, 2, true]]);
t("dance", { T: 1 }, true, [0, 0, 1, 1], [[1, 1], [1, 0]]); t("dance", { T: 1 }, false, [0, 0, 1, 1], [[1, 1]]);
t("self", { O: 2 }, true, [0, 2, 1, 1]); t("self", { O: 2 }, false, [2, 0, 1, 1]);
const missing = Object.keys(KINDS).filter((k) => !done.has(k)); assert.equal(missing.length, 0, "untested: " + missing);

// The one that went wrong: say the word, forget to tap, get asked, get the points.
const G = new Game("T"), H = [1, 2, 3].map((i) => G.join({ token: "tokentok" + i, id: "pabcdef" + i, name: "P" + i, av: [] }).id); G.act(H[0], { t: "cfg", teach: false }); G.act(H[0], { t: "start" });
const run = (ph) => { for (let i = 0; i < 4000 && G.S.phase !== ph; i++) G.tick(250); assert.equal(G.S.phase, ph); };
run("deal"); Object.assign(G.S.cur.h[H[0]], { k: "spoken:x", a: {}, spoken: true, claimed: false, text: "Work the word “pirate” into your argument.", pts: 200 }); for (const id of H.slice(1)) Object.assign(G.S.cur.h[id], { k: "keep", a: { T: H[0] }, spoken: false, claimed: false });
run("own"); assert(G.view(H[0]).me.note.ask && !G.view(H[1]).me.note.ask); G.act(H[0], { t: "claim", on: true }); run("claims"); for (const id of H.slice(1)) G.act(id, { t: "vote", of: H[0], yes: true }); run("scores");
const row = G.S.cur.expose.find((r) => r.pid === H[0]); assert.equal(row.state, "done"); assert.equal(row.pts, 200); console.log("all", done.size, "tracked missions judged correctly;", row.why);
