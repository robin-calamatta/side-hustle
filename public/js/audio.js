// All sound is synthesised here: original tunes, no audio files, nothing to license.
let ctx, master, music, fx, on = { music: true, voice: true }, track = null, step = 0, nextAt = 0, timer, noise;
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function unlock() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = on.music ? 0.32 : 0; music.connect(master);
  fx = ctx.createGain(); fx.gain.value = 0.6; fx.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  timer = setInterval(pump, 60);
}
export function setOn(k, v) { on[k] = v; if (k === "music" && ctx) music.gain.setTargetAtTime(v ? 0.32 : 0, ctx.currentTime, 0.1); if (k === "voice" && !v && window.speechSynthesis) speechSynthesis.cancel(); }
export const isOn = (k) => on[k];

function tone(out, type, f, t, len, vol, f2) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03);
}
function hiss(out, t, len, vol, freq, type) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type || "highpass"; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02);
}

// Patterns: 16 steps a bar. b = bass, c = chord stabs, m = melody. Numbers are offsets from the root; "." rests.
const T = {
  lobby: { bpm: 112, swing: 0.16, root: 45, kick: "x..x..x.x..x....", snare: "....x.......x..x", hat: "x.xxx.xxx.xxx.xx",
    b: ["0..0..7.10.7.5.3.", "5..5..12.10.5.3.0."], bars: [0, 0, 5, 3], chord: [0, 3, 7, 10], c: "..x...x...x..x..", m: "12 . 15 . . 17 . 19 . . 17 . 15 . 12 .|. . 10 . 12 . . 15 . 12 . 10 . 7 . .|19 . . 17 . . 15 . 17 . . 12 . . . .|15 . 17 . 15 . 12 . 10 . 12 . . . . ." },
  sneak: { bpm: 126, swing: 0.1, root: 43, kick: "x.......x.......", snare: "", hat: "..x...x...x...x.", bars: [0, 0, 1, 0, 5, 5, 1, 0], chord: [0, 3, 7], c: "", pluck: "0...7...6...7...|0...7...8.7.6.3.", m: "12 . . 11 12 . . . 15 . 14 . . . . .|. . 12 . 11 . 10 . 9 . . . 8 . . .|13 . . 12 13 . . . 16 . 15 . . . . .|12 . . . 7 . . . 3 . . . 0 . . ." },
  dark: { bpm: 92, swing: 0, root: 33, kick: "x.x.....x.x.....", snare: "", hat: "x...x...x...x...", bars: [0, 1], chord: [0, 1], c: "", drone: true, m: "" },
  show: { bpm: 132, swing: 0.12, root: 48, kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...xx", bars: [0, -3, 5, 7], chord: [0, 4, 7, 9], c: "x..x..x...x.x...", b: ["0...4...7...9...", "0...7...4...7..."], m: "12 . . 16 . . 19 . 21 . 19 . 16 . . .|12 . . 16 . . 19 . 16 . 14 . 12 . . .|17 . . 21 . . 24 . 21 . 19 . 17 . . .|19 . 21 . 23 . 24 . 26 . . . 23 . . ." },
};
function pump() {
  if (!ctx || !track) return; const k = T[track], len = 60 / k.bpm / 4; if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.18) {
    const s = step % 16, bar = Math.floor(step / 16), t = nextAt + (s % 2 ? len * k.swing : 0), r = k.root + k.bars[bar % k.bars.length];
    if (k.kick[s] === "x") tone(music, "sine", 130, t, 0.2, 0.9, 42);
    if (k.snare[s] === "x") { hiss(music, t, 0.14, 0.35, 1500); tone(music, "triangle", 190, t, 0.09, 0.3, 120); }
    if (k.hat[s] === "x") hiss(music, t, 0.04, 0.13, 7500);
    if (k.c && k.c[s] === "x") k.chord.forEach((n) => tone(music, "triangle", hz(r + 12 + n), t, 0.16, 0.13));
    if (k.pluck && s % 2 === 0) { const p = k.pluck.split("|")[bar % 2][s]; if (p !== ".") tone(music, "triangle", hz(r + +p), t, 0.2, 0.55); }
    if (k.b && s % 2 === 0) { const line = [[0, 0, 7, 10, 7, 5, 3, 7], [0, 4, 7, 9, 12, 9, 7, 4]][track === "show" ? 1 : 0]; if ((s / 2 + bar) % 3 !== 1) tone(music, "sawtooth", hz(r - 12 + line[s / 2]), t, 0.17, 0.22); }
    if (k.drone && s === 0) { tone(music, "sawtooth", hz(r), t, len * 15, 0.16); tone(music, "sawtooth", hz(r + 6.05), t, len * 15, 0.07); }
    if (k.m) { const m = k.m.split("|"), n = m[bar % m.length].split(" ")[s]; if (n !== "." && n !== undefined) tone(music, "square", hz(k.root + 12 + +n), t, 0.15, 0.085); }
    nextAt += len; step++;
  }
}
export function play(name) { if (track === name) return; track = name; step = 0; if (ctx) nextAt = ctx.currentTime + 0.06; }

export function sfx(n, a) {
  if (!ctx || ctx.state !== "running") return; const t = ctx.currentTime, up = (notes, gap, type, v) => notes.forEach((x, i) => tone(fx, type || "square", hz(x), t + i * gap, 0.16, v || 0.16));
  switch (n) {
    case "pop": tone(fx, "sine", 340 + (a || 0) * 45, t, 0.11, 0.4, 900); break;
    case "hop": tone(fx, "triangle", 260, t, 0.16, 0.3, 620); break;
    case "tick": tone(fx, "square", 1150, t, 0.035, 0.12); break;
    case "whoosh": hiss(fx, t, 0.38, 0.4, 900, "bandpass"); break;
    case "ding": up([76, 83], 0.08, "triangle", 0.35); break;
    case "win": up([60, 64, 67, 72, 76, 79], 0.075, "square", 0.14); break;
    case "lose": up([55, 54, 53, 50], 0.17, "sawtooth", 0.13); break;
    case "stamp": tone(fx, "sine", 170, t, 0.24, 0.95, 40); hiss(fx, t, 0.09, 0.5, 700); break;
    case "siren": for (let i = 0; i < 4; i++) { tone(fx, "sawtooth", 520, t + i * 0.36, 0.18, 0.2, 940); tone(fx, "sawtooth", 940, t + i * 0.36 + 0.18, 0.18, 0.2, 520); } break;
    case "out": tone(fx, "sawtooth", 420, t, 0.95, 0.3, 32); hiss(fx, t, 0.35, 0.3, 300, "lowpass"); break;
    case "drum": for (let i = 0; i < 22; i++) hiss(fx, t + i * 0.052, 0.05, 0.08 + i * 0.012, 1100); break;
    case "fan": up([60, 60, 60, 65, 69, 72], 0.12, "sawtooth", 0.15); [65, 69, 72, 77].forEach((x) => tone(fx, "sawtooth", hz(x), t + 0.74, 1, 0.1)); break;
    case "coin": tone(fx, "square", 988, t, 0.07, 0.12); tone(fx, "square", 1319, t + 0.07, 0.24, 0.12); break;
  }
}

// ---- the host's voice (uses whatever voices the TV or computer has) ----
let voice = null;
function pickVoice() {
  if (!window.speechSynthesis) return; const l = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  voice = l.find((v) => /natural|neural/i.test(v.name) && /guy|andrew|brian|ryan|christopher/i.test(v.name)) || l.find((v) => /google uk english male|daniel|google us english/i.test(v.name)) || l.find((v) => /natural|premium|enhanced/i.test(v.name)) || l[0] || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export function speak(text, done) {
  if (!on.voice || !window.speechSynthesis || !voice) return false;
  const u = new SpeechSynthesisUtterance(text.replace(/[“”]/g, "")); u.voice = voice; u.rate = 1.12; u.pitch = 0.95;
  const quiet = (v) => { if (ctx && on.music) music.gain.setTargetAtTime(v, ctx.currentTime, 0.12); };
  u.onstart = () => quiet(0.12); u.onend = u.onerror = () => { quiet(0.32); done(); };
  speechSynthesis.speak(u); return true;
}
export const hush = () => { if (window.speechSynthesis) speechSynthesis.cancel(); if (ctx && on.music) music.gain.setTargetAtTime(0.32, ctx.currentTime, 0.12); };
