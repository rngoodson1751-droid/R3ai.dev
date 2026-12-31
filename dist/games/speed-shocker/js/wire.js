// The wire between two devices: the game and a phone controller, or two heroes playing together. Both open a WebSocket to r3ai.dev to find each other, then try a direct
// WebRTC link over the home Wi-Fi, which is quicker. If that cannot be made, the WebSocket carries the sticks instead.
export const CODE = /^[A-HJ-NP-Z2-9]{5}$/;
export const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(5)); return [...r].map(x => A[x % 32]).join(''); };

export function wire(role, code, on) {
  let ws = null, pc = null, dc = null, shut = false, tries = 0, timer = 0, peer = false, waitIce = [];
  const state = () => on.state?.({ online: ws?.readyState === 1, peer, direct: dc?.readyState === 'open' });
  const sig = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const dropRtc = () => { try { dc?.close(); pc?.close(); } catch { } dc = pc = null; waitIce = []; };
  const useDc = c => { dc = c; c.onopen = c.onclose = state; c.onmessage = e => on.data(e.data, true); };
  function rtc() {
    dropRtc(); if (!window.RTCPeerConnection) return; const p = pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
    p.onicecandidate = e => e.candidate && pc === p && sig({ k: 'ice', c: e.candidate.toJSON() }); p.ondatachannel = e => useDc(e.channel);
    p.onconnectionstatechange = () => { if (pc === p && p.connectionState === 'failed') { dropRtc(); state(); } }; return p;
  }
  async function offer() { const p = rtc(); if (!p) return; useDc(p.createDataChannel('pad', { ordered: false, maxRetransmits: 0 })); await p.setLocalDescription(await p.createOffer()); sig({ k: 'offer', d: p.localDescription }); }
  async function signal(m) {
    try {
      if (m.k === 'offer') { const p = rtc(); if (!p) return; const early = waitIce; await p.setRemoteDescription(m.d); await p.setLocalDescription(await p.createAnswer()); sig({ k: 'answer', d: p.localDescription }); for (const c of early.concat(waitIce)) await p.addIceCandidate(c); waitIce = []; }
      else if (m.k === 'answer' && pc) { await pc.setRemoteDescription(m.d); for (const c of waitIce) await pc.addIceCandidate(c); waitIce = []; }
      else if (m.k === 'ice') { if (pc?.remoteDescription) await pc.addIceCandidate(m.c); else waitIce.push(m.c); }
    } catch { }       // no direct link: the WebSocket keeps working
  }
  function open() {
    if (shut) return; const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/pad?room=${code}&role=${role}`);
    s.onopen = () => { tries = 0; state(); };
    s.onmessage = e => { if (typeof e.data !== 'string') return; if (e.data[0] !== '{') return on.data(e.data, false); let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.k === 'peer') { peer = m.on; if (!peer) dropRtc(); else if (role === 'pad' || role === 'guest') offer().catch(() => { }); state(); } else if (['offer', 'answer', 'ice'].includes(m.k)) signal(m); };
    s.onclose = e => { if (ws !== s) return; peer = false; dropRtc(); state(); if (e.code === 4001) { shut = true; on.replaced?.(); return; } if (!shut) timer = setTimeout(open, Math.min(8000, 500 * 1.7 ** tries++)); };
  }
  open(); const wake = () => { if (!document.hidden && !shut && (!ws || ws.readyState > 1)) { clearTimeout(timer); tries = 0; open(); } }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return { code, get direct() { return dc?.readyState === 'open'; }, get ready() { return peer; },
    send(t) { if (dc?.readyState === 'open') { if (dc.bufferedAmount < 2000) dc.send(t); return true; } if (peer && ws?.readyState === 1) { ws.send(t); return true; } return false; },
    close() { shut = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); dropRtc(); ws?.close(); } };
}
