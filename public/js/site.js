import { avatar } from "./avatar.js";
import "./install.js";
const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = new URLSearchParams(location.search); if (q.get("r")) location.replace("/play?r=" + encodeURIComponent(q.get("r")));
$("#tvurl").textContent = location.host + "/tv";
$("#join").onsubmit = (e) => { e.preventDefault(); const c = $("#code").value.toUpperCase().replace(/[^A-Z]/g, ""); if (c.length === 4) location.href = "/play?r=" + c; else $("#code").focus(); };

// ---- the little show in the hero ----
const QS = [["Is cereal soup?", "Obviously", "Get out"], ["Which one fights harder?", "One huge duck", "100 tiny horses"], ["A hot dog is:", "A sandwich", "Its own thing"], ["Pick your bodyguard.", "17 chickens", "One bored bear"]];
const GUYS = [[4, 2, 0, 1, 6], [3, 0, 1, 0, 2], [5, 4, 4, 2, 9], [1, 3, 3, 5, 5]], floor = $("#floor"), show = $(".show");
floor.innerHTML = `<div class="opt a"></div><div class="opt b"></div>` + GUYS.map((g) => `<div class="guy"><div>${avatar(g)}</div></div>`).join("");
const guys = [...floor.querySelectorAll(".guy")]; let side = [0, 0, 1, 1];
function stand() { [0, 1].forEach((s) => { const l = guys.filter((_, i) => side[i] === s), c = s ? 73 : 27, gap = l.length > 3 ? 11 : 14; l.forEach((g, i) => (g.style.left = c + (i - (l.length - 1) / 2) * gap + "%")); }); }
function swap(i) { side[i] = 1 - side[i]; const g = guys[i]; g.classList.remove("hop"); void g.offsetWidth; g.classList.add("hop"); stand(); }
stand(); const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
for (let n = 0; ; n = (n + 1) % QS.length) {
  $("#ask").textContent = QS[n][0]; floor.children[0].textContent = QS[n][1]; floor.children[1].textContent = QS[n][2]; if (calm) break;
  for (let k = 0; k < 4; k++) { await wait(1000); while (document.hidden) await wait(500); swap(Math.floor(Math.random() * 4)); }
  await wait(900); if (n % 2) { show.classList.add("isb"); await wait(1700); show.classList.remove("isb"); } else { show.classList.add("dark"); await wait(900); swap(1); await wait(1100); show.classList.remove("dark"); }
}
