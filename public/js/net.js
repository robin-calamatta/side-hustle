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
  const drop = () => { const old = ws; old.onopen = old.onmessage = old.onclose = null; try { old.close(); } catch (e) {} if (onStatus) onStatus(false); open(); };
  let began = Date.now(), last = ws;
  beat = setInterval(() => { // Notice a dead line within seconds, instead of trusting the browser to say so.
    if (ws !== last) { last = ws; began = Date.now(); }
    if (ws.readyState === 1) { if (Date.now() - seen > 11000) drop(); else ws.send('{"t":"ping"}'); } else if (ws.readyState === 0 && Date.now() - began > 8000) drop();
  }, 4000);
  const wake = () => { if (document.hidden || dead) return; if (ws.readyState > 1 || Date.now() - seen > 9000) { tries = 0; drop(); } };
  document.addEventListener("visibilitychange", wake); addEventListener("online", wake);
  return { send(m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close() { dead = true; clearInterval(beat); clearTimeout(wait); ws.close(); } };
}
