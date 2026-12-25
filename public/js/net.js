// A socket that keeps itself alive and comes back after a phone goes to sleep.
export function connect(path, { hello, onState, onError, onStatus }) {
  let ws, dead = false, tries = 0, beat, seen = 0, wait;
  const url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;
  function open() {
    clearTimeout(wait); if (dead) return;
    const me = ws = new WebSocket(url);
    me.onopen = () => { tries = 0; seen = Date.now(); if (hello) me.send(JSON.stringify(hello())); if (onStatus) onStatus(true); };
    me.onmessage = (e) => { seen = Date.now(); const m = JSON.parse(e.data); if (m.pong) return; if (m.error) { dead = true; me.close(); onError(m.error); return; } onState(m); };
    me.onclose = () => { if (me !== ws || dead) return; if (onStatus) onStatus(false); wait = setTimeout(open, Math.min(4000, 300 * Math.pow(1.6, tries++))); };
  }
  open();
  beat = setInterval(() => { if (ws.readyState === 1) { if (Date.now() - seen > 25000) { ws.close(); } else ws.send('{"t":"ping"}'); } }, 9000);
  const wake = () => { if (!document.hidden && !dead && ws.readyState > 1) { tries = 0; open(); } };
  document.addEventListener("visibilitychange", wake); addEventListener("online", wake);
  return { send(m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close() { dead = true; clearInterval(beat); clearTimeout(wait); ws.close(); } };
}
