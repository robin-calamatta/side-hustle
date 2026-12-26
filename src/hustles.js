// The secret missions the game can check by itself. Each entry:
//   pts    what it's worth
//   make   (x) => args or null if it can't work right now
//   text   (args, x) => what the player reads
//   ok     (args, x) => did it happen?
//   keep   true if it's allowed to be already true when dealt
//   pair   true if two people can share it
// x = { me, others, n, opts, show, name(pid), fin(pid), swaps(pid), hist, count(i), tops(), busts, pick(list) }
import { SPOKEN, WORDS, PHRASES } from "./content.js";

const q = (s) => `“${s}”`;
const soleTop = (x) => { const t = x.tops(); return t.length === 1 ? t[0] : -1; };

export const KINDS = {
  swap: { pts: 250, pair: 1, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Get ${x.name(a.T)} to change their answer.`, ok: (a, x) => x.swaps(a.T) > 0 },
  keep: { pts: 150, keep: 1, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Keep ${x.name(a.T)} exactly where they are. No changing answers.`, ok: (a, x) => x.swaps(a.T) === 0 },
  stir: { pts: 300, pair: 1, make: (x) => x.n >= 4 ? { N: Math.max(2, Math.floor((x.n - 1) / 2)) } : null, text: (a) => `Get at least ${a.N} other people to change their answers.`, ok: (a, x) => x.others.filter((p) => x.swaps(p) > 0).length >= a.N },
  tie: { pts: 350, pair: 1, make: (x) => x.opts.length > 2 || x.n % 2 === 0 ? {} : null, text: () => "Make the vote end in a tie for first place.", ok: (a, x) => x.tops().length > 1 },
  top: { pts: 300, pair: 1, make: (x) => ({ O: x.pick(x.opts.map((_, i) => i)) }), text: (a, x) => `Make ${q(x.opts[a.O])} the most popular answer. Ties don't count.`, ok: (a, x) => soleTop(x) === a.O },
  sink: { pts: 250, pair: 1, make: (x) => { const t = soleTop(x); return t < 0 ? null : { O: t }; }, text: (a, x) => `${q(x.opts[a.O])} is winning. Make sure it doesn't end up in first on its own.`, ok: (a, x) => soleTop(x) !== a.O },
  empty: { pts: 300, pair: 1, make: (x) => { const l = x.opts.map((_, i) => i).filter((i) => x.count(i) >= 1 && x.count(i) <= 2 && x.fin(x.me) !== i); return l.length ? { O: x.pick(l) } : null; }, text: (a, x) => `Clear everyone off ${q(x.opts[a.O])}. Nobody left on it at the end.`, ok: (a, x) => x.count(a.O) === 0 },
  unite: { pts: 250, pair: 1, make: (x) => { if (x.others.length < 2) return null; const T = x.pick(x.others), U = x.pick(x.others.filter((p) => p !== T)); return { T, U }; }, text: (a, x) => `Get ${x.name(a.T)} and ${x.name(a.U)} to finish on the same answer.`, ok: (a, x) => x.fin(a.T) === x.fin(a.U) },
  split: { pts: 250, pair: 1, make: (x) => { if (x.others.length < 2) return null; const T = x.pick(x.others), U = x.pick(x.others.filter((p) => p !== T)); return { T, U }; }, text: (a, x) => `Break up ${x.name(a.T)} and ${x.name(a.U)}. They can't finish on the same answer.`, ok: (a, x) => x.fin(a.T) !== x.fin(a.U) },
  recruit: { pts: 300, make: () => ({}), text: () => "Get someone to switch to your answer and stay. You can't move.", ok: (a, x) => x.swaps(x.me) === 0 && x.others.some((p) => x.swaps(p) > 0 && x.fin(p) === x.fin(x.me)) },
  bait: { pts: 400, make: () => ({}), text: () => "Act so shady that someone BUSTS you and gets it wrong.", ok: (a, x) => x.busts.some((b) => b.of === x.me && !b.ok) },
  trigger: { pts: 350, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Get ${x.name(a.T)} to hit BUSTED on anybody.`, ok: (a, x) => x.busts.some((b) => b.by === a.T) },
  fidget: { pts: 200, make: () => ({ N: 3 }), text: (a) => `Change your answer at least ${a.N} times without getting busted.`, ok: (a, x) => x.swaps(x.me) >= a.N },
  dark: { pts: 350, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Get ${x.name(a.T)} to change their answer during the blackout.`, ok: (a, x) => x.hist.some((h) => h[0] === a.T && h[3]) },
  shadow: { pts: 150, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Finish on the same answer as ${x.name(a.T)}.`, ok: (a, x) => x.fin(a.T) === x.fin(x.me) },
  repel: { pts: 300, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Get ${x.name(a.T)} off your answer. You can't move.`, ok: (a, x) => x.swaps(x.me) === 0 && x.fin(a.T) !== x.fin(x.me) },
  exact: { pts: 300, make: (x) => ({ O: x.pick(x.opts.map((_, i) => i)), N: 1 + Math.floor(Math.random() * Math.min(3, x.n - 1)) }), text: (a, x) => `Make ${q(x.opts[a.O])} finish with exactly ${a.N} ${a.N === 1 ? "person" : "people"} on it.`, ok: (a, x) => x.count(a.O) === a.N },
  unanimous: { pts: 500, make: (x) => x.n <= 6 ? {} : null, text: () => "Get absolutely everyone onto the same answer.", ok: (a, x) => x.tops().length === 1 && x.count(x.tops()[0]) === x.n },
  rock: { pts: 450, make: (x) => x.n <= 5 ? {} : null, text: () => "Be the only person who never changes their answer.", ok: (a, x) => x.swaps(x.me) === 0 && x.others.every((p) => x.swaps(p) > 0) },
  peace: { pts: 200, keep: 1, make: (x) => x.n >= 4 ? {} : null, text: () => "Keep the peace. Nobody hits BUSTED this turn.", ok: (a, x) => x.busts.length === 0 },
  dance: { pts: 300, make: (x) => ({ T: x.pick(x.others) }), text: (a, x) => `Get ${x.name(a.T)} to change their answer twice.`, ok: (a, x) => x.swaps(a.T) >= 2 },
  self: { pts: 250, make: (x) => x.show === "who" && x.opts.includes(x.name(x.me)) ? { O: x.opts.indexOf(x.name(x.me)) } : null, text: () => "Get at least one other person to vote for you.", ok: (a, x) => x.others.some((p) => x.fin(p) === a.O) },
};

// The first turn only uses missions anyone can understand at a glance.
export const EASY = ["swap", "keep", "top", "shadow", "unite", "split"];

// How to actually do it, shown under the mission on the phone.
export const TIP = {
  swap: "Talk them into a different answer. Out loud!", keep: "If they waver, talk them out of it.", stir: "Argue well enough that people move.", tie: "Two answers need the same number of people. Move yourself or others.",
  top: "Convince people to pick it. Pick it yourself too.", sink: "Talk people into leaving it.", empty: "Talk everyone off that answer.",
  unite: "Talk one of them into joining the other.", split: "Talk one of them into moving.", recruit: "Pick your spot, stay there, and sell it.", bait: "Look guilty. Act weird. Get accused of the wrong thing.", trigger: "Make them suspicious of somebody.",
  fidget: "Just keep tapping different answers. Look casual.", dark: "In the last 8 seconds the lights go out. Get them to move then.", shadow: "Watch where they go, or bring them to you.", repel: "Make your answer sound terrible to them.", exact: "Count heads on the TV and move people around.",
  unanimous: "Everyone, same answer. Good luck.", rock: "Stay put. Get everyone else to move.", peace: "Keep everyone calm and unsuspicious.", dance: "Talk them into it, then talk them out of it.", self: "Make the case for yourself.",
};
export const SPOKEN_TIP = "The game can't hear you. Do it out loud, then tap “I did it”. The room votes.";

// Why it worked or didn't, shown when the missions are revealed.
const times = (n) => (n === 0 ? "never switched" : n === 1 ? "switched once" : `switched ${n} times`), people = (n) => (n === 1 ? "1 person" : `${n} people`);
const topLine = (x) => { const t = x.tops(); return t.length > 1 ? "It ended in a tie." : `${q(x.opts[t[0]])} was the most popular.`; };
const pairLine = (x, a, b) => (x.fin(a) === x.fin(b) ? "They finished on the same answer." : "They finished on different answers.");
export const WHY = {
  swap: (a, x) => `${x.name(a.T)} ${times(x.swaps(a.T))}.`, keep: (a, x) => `${x.name(a.T)} ${times(x.swaps(a.T))}.`, dance: (a, x) => `${x.name(a.T)} ${times(x.swaps(a.T))}.`,
  stir: (a, x) => `${people(x.others.filter((p) => x.swaps(p) > 0).length)} switched. It needed ${a.N}.`, tie: (a, x) => topLine(x), top: (a, x) => topLine(x), sink: (a, x) => topLine(x), unanimous: (a, x) => `${people(x.count(x.tops()[0]))} out of ${x.n} finished on ${q(x.opts[x.tops()[0]])}.`,
  empty: (a, x) => `${people(x.count(a.O))} finished on it.`, exact: (a, x) => `${people(x.count(a.O))} finished on it.`,
  unite: (a, x) => pairLine(x, a.T, a.U), split: (a, x) => pairLine(x, a.T, a.U), shadow: (a, x) => pairLine(x, a.T, x.me), repel: (a, x) => (x.swaps(x.me) ? "They moved, and they weren't allowed to." : pairLine(x, a.T, x.me)),
  recruit: (a, x, ok) => (x.swaps(x.me) ? "They moved, and they weren't allowed to." : ok ? "Someone came over and stayed." : "Nobody came over."), bait: (a, x, ok) => (ok ? "Someone accused them and got it wrong." : "Nobody fell for it."), trigger: (a, x, ok) => `${x.name(a.T)} ${ok ? "accused someone" : "never accused anyone"}.`,
  fidget: (a, x) => `They ${times(x.swaps(x.me))}. It needed ${a.N}.`, dark: (a, x, ok) => `${x.name(a.T)} ${ok ? "moved in the dark" : "stayed put in the dark"}.`, rock: (a, x, ok) => (ok ? "Everyone moved but them." : x.swaps(x.me) ? "They moved." : "Not everyone else moved."), peace: (a, x, ok) => (ok ? "Nobody got accused." : "Someone got accused."), self: (a, x, ok) => (ok ? "They got a vote." : "Nobody voted for them."),
};

export function makeAuto(x, pairOnly, only) {
  const keys = Object.keys(KINDS).filter((k) => (!pairOnly || KINDS[k].pair) && (!only || only.includes(k)));
  for (let i = 0; i < 60; i++) {
    const k = x.pick(keys), K = KINDS[k], a = K.make(x);
    if (!a || (!K.keep && K.ok(a, x))) continue;
    return { k, a, text: K.text(a, x), pts: K.pts };
  }
  return { k: "fidget", a: { N: 3 }, text: KINDS.fidget.text({ N: 3 }), pts: 200 };
}

export function makeSpoken(x, humans) {
  const T = humans.length ? x.pick(humans) : null;
  for (let i = 0; i < 30; i++) {
    const [t, pts] = x.pick(SPOKEN);
    if (t.includes("{T}") && !T) continue;
    return { k: "spoken:" + t, a: {}, pts, spoken: true, text: t.replace(/\{T\}/g, T ? x.name(T) : "").replace("{W}", x.pick(WORDS)).replace("{P}", x.pick(PHRASES)) };
  }
  return makeAuto(x);
}

// Secret goals that last the whole game.
export const CONS = [
  { t: (a) => `Change your answer at least ${a.N} times over the whole game.`, make: (x) => ({ N: x.turns + 3 }), ok: (p, a) => p.st.swaps >= a.N, pts: 500 },
  { now: 1, t: (a) => `Change your answer no more than ${a.N} times all game.`, make: () => ({ N: 2 }), ok: (p, a) => p.st.swaps <= a.N, pts: 400 },
  { t: (a) => `Finish on the most popular answer in at least ${a.N} turns.`, make: (x) => ({ N: Math.ceil(x.turns * 0.7) }), ok: (p, a) => p.st.top >= a.N, pts: 500 },
  { t: (a) => `Hit BUSTED at least ${a.N} times. Being right is optional.`, make: () => ({ N: 3 }), ok: (p, a) => p.st.busts >= a.N, pts: 500 },
  { now: 1, t: () => "Never touch the BUSTED button, all game.", make: () => ({}), ok: (p) => p.st.busts === 0, pts: 400 },
  { t: (a) => `Get accused at least ${a.N} times.`, make: () => ({ N: 2 }), ok: (p, a) => p.st.accused >= a.N, pts: 500 },
  { t: (a) => `Finish at least ${a.N} secret missions.`, make: (x) => ({ N: Math.ceil(x.turns / 2) }), ok: (p, a) => p.st.pulled >= a.N, pts: 500 },
  { t: (a) => `Fail at least ${a.N} secret missions. Yes, on purpose.`, make: (x) => ({ N: Math.ceil(x.turns / 2) }), ok: (p, a) => p.st.failed >= a.N, pts: 500 },
  { t: (a) => `Change your answer in the blackout in at least ${a.N} turns.`, make: () => ({ N: 3 }), ok: (p, a) => p.st.dark >= a.N, pts: 500 },
  { t: (a, x) => `Finish on the same answer as ${x.name(a.T)} in at least ${a.N} turns.`, make: (x) => ({ T: x.pick(x.others), N: Math.ceil(x.turns * 0.6) }), ok: (p, a) => (p.st.same[a.T] || 0) >= a.N, pts: 500 },
  { now: 1, t: (a, x) => `Finish on the same answer as ${x.name(a.T)} no more than ${a.N} times.`, make: (x) => ({ T: x.pick(x.others), N: 1 }), ok: (p, a) => (p.st.same[a.T] || 0) <= a.N, pts: 500 },
];
