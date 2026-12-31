// Rooms for Speed Shocker: a phone controller with its game, or two heroes on a team. One Durable Object per code passes short messages between the
// game on a big screen and the phone holding the sticks. It keeps nothing: no names, no log, no storage.
import { DurableObject } from 'cloudflare:workers';

export const ROOM = /^[A-HJ-NP-Z2-9]{5}$/;            // no I, O, 0 or 1, so a code is easy to read off a TV
const PAIR = { game: 'pad', pad: 'game', host: 'guest', guest: 'host' };      // a phone controller, or two heroes playing together
const MAX = 16000;                                     // the largest thing sent is a WebRTC offer

export function padLink(request, env, url) {
  const room = url.searchParams.get('room') || '', role = url.searchParams.get('role');
  const origin = request.headers.get('origin');
  if (request.headers.get('upgrade') !== 'websocket') return new Response('This address is for the game controller.', { status: 426 });
  if (origin !== url.origin || !ROOM.test(room) || !Object.hasOwn(PAIR, role || '')) return new Response('Not allowed.', { status: 403 });
  return env.PADS.get(env.PADS.idFromName(role === 'host' || role === 'guest' ? 'team-' + room : room)).fetch(request);
}

export class PadRoom extends DurableObject {
  async fetch(request) {
    const role = new URL(request.url).searchParams.get('role'), [client, server] = Object.values(new WebSocketPair());
    for (const old of this.ctx.getWebSockets(role)) { try { old.close(4001, 'replaced'); } catch { } }      // the newest screen or phone wins
    this.ctx.acceptWebSocket(server, [role]);
    const other = this.live(PAIR[role]);
    server.send(JSON.stringify({ k: 'peer', on: other.length > 0 }));
    for (const ws of other) this.pass(ws, JSON.stringify({ k: 'peer', on: true }));
    return new Response(null, { status: 101, webSocket: client });
  }
  live(role) { return this.ctx.getWebSockets(role).filter(ws => ws.readyState === 1); }
  pass(ws, text) { try { ws.send(text); } catch { } }
  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > MAX) return;
    const [role] = this.ctx.getTags(ws); for (const o of this.live(PAIR[role])) this.pass(o, text);
  }
  webSocketClose(ws, code) {
    const [role] = this.ctx.getTags(ws); try { ws.close(code === 1006 || code === 1005 ? 1000 : code); } catch { }
    if (!this.live(role).some(o => o !== ws)) for (const o of this.live(PAIR[role])) this.pass(o, JSON.stringify({ k: 'peer', on: false }));
  }
  webSocketError(ws) { this.webSocketClose(ws, 1011); }
}
