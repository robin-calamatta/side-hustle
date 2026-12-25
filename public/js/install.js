// One button that installs the game, using the best route each device has.
//  1. navigator.install()      newest Chrome and Edge on computers
//  2. beforeinstallprompt      Chrome, Edge and Samsung Internet, including Android
//  3. iPhone and iPad          Apple gives websites no install button, so we point at Share
// The browser always shows its own final "Install" question. No website can skip that.
const ua = navigator.userAgent;
export const isApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const isIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let evt = null, want = false, done = false, busy = null; const IDLE = "Download the game";
const paint = (t, cls) => document.querySelectorAll("[data-install]").forEach((b) => { b.textContent = t; b.classList.toggle("loading", cls === "loading"); });
export const label = () => (done ? "Open the game" : evt && want ? "Install now" : want ? "Getting it ready…" : IDLE);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); evt = e; if (want) { clearTimeout(busy); paint("Install now"); } });
addEventListener("appinstalled", () => { evt = null; done = true; paint("Open the game"); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

const share = `<svg viewBox="0 0 60 60" width="60" height="60"><path d="M20 24H14V52H46V24H40M30 38V8M20 17L30 7L40 17" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`, plus = `<svg viewBox="0 0 60 60" width="60" height="60"><rect x="9" y="9" width="42" height="42" rx="10" fill="none" stroke="currentColor" stroke-width="5"/><path d="M30 20V40M20 30H40" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>`;
function card(html) {
  const d = document.createElement("div"); d.className = "inst"; d.innerHTML = `<div role="dialog" aria-label="Install">${html}<button>OK</button></div>`;
  d.onclick = (e) => { if (e.target === d || e.target.tagName === "BUTTON") d.remove(); }; document.body.appendChild(d); d.querySelector("button").focus();
}
export async function install() {
  if (done) { location.href = "/play"; return; }
  if (evt) { const p = evt; evt = null; want = false; p.prompt(); const c = await p.userChoice; if (c.outcome !== "accepted") paint(IDLE); return; }
  if (navigator.install && isSecureContext) { try { await navigator.install(); done = true; paint("Open the game"); return; } catch (e) { if (e.name === "AbortError") return; } }
  if (isIos) return card(`<div class="hop2"><i>${share}<b>Share</b></i><em>→</em><i>${plus}<b>Add to Home Screen</b></i></div>`);
  if (!("onbeforeinstallprompt" in window) || !isSecureContext) return card(`<p>This browser can't install apps. Open this page in Chrome, or just play right here.</p>`);
  if (want) return; // Chrome unlocks installing after a tap and about 30 seconds on the site.
  want = true; paint("Getting it ready…", "loading");
  busy = setTimeout(() => { want = false; paint(IDLE); card(`<p>Your browser isn't offering the install. If you already have Side Hustle, it's with your other apps.</p>`); }, 34000);
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-install]")) install(); });
