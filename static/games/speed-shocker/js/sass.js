// What C.L.A.R.U.S. says when nobody asked. Each list is used in a shuffled order, never more than one remark every half minute or so.
import { V } from './util.js';
const SASS = {
  crash: ['That was a building, Captain. They tend to stay where they are.', 'Ten out of ten for speed. Two out of ten for steering.', 'I am putting that one under modern art.', 'The wall is fine. Thank you for asking.', 'We have brakes, you know. I installed them myself.'],
  fast: ['Oh, now we are flying. Somebody hold my imaginary hat.', 'The speed limit called. I let it go to voicemail.', 'Faster than a school bus. Much faster than a Monday.', 'If I had a stomach, it would be back there somewhere.'],
  idle: ['Take your time. I am only the smartest computer in several universes.', 'Are we hovering on purpose, or is this a snack break?', 'I have counted every cloud. Twice. Shall we do something heroic?', 'Lovely view. Lovely silence. I give it ten seconds.', 'If you need me, I will be here. In your helmet. Where I live.'],
  win: ['That was so good I nearly applauded. I settled for a beep.', 'Show off. Do it again.', 'Somebody had their vegetables today.', 'I taught you that. Just now. With my mind.'],
  hit: ['Rude! Did you see that? Rude.', 'Excuse me, I just waxed this armor.', 'Oh, it is going to be sorry it did that.'],
  pals: ['You two again. I should have brought popcorn.', 'Look at you both. Best team in the multiverse, and I have checked.'] };
const LOVE = ['The Power of Love! Oh, I am not crying. There is a star in my eye.', 'The Power of Love! Every enemy, defeated by a hug. I love this job.', 'The Power of Love! Go on then, I felt that one in my circuits.', 'The Power of Love! Science cannot explain it. I have tried.'];
export function makeSass(G) {
  const deck = {}, pick = k => { const d = deck[k]?.length ? deck[k] : deck[k] = [...(k === 'love' ? LOVE : SASS[k])].sort(() => Math.random() - .5); return d.pop(); }; let wait = 25, idle = 0, fast = 0, pops = 0, pals = 0; const was = V();
  const say = (k, gap = 34) => { if (wait > 0 || G.hud.busy) return false; wait = gap + Math.random() * 14; G.hud.say('clarus', pick(k)); return true; };
  return { love: () => { G.hud.clear(); G.hud.say('clarus', pick('love')); wait = Math.max(wait, 15); }, crash: v => { if (v > 20) say('crash'); }, hit: () => Math.random() < .4 && say('hit'),
    tick(dt) { wait -= dt; idle = G.speed < 2 ? idle + dt : 0; fast = G.speed > 60 ? fast + dt : 0; pops = Math.max(0, pops - dt * .25); const near = G.net?.on && G.net.mate?.close; pals = near ? pals + dt : 0; if (idle > 20 && say('idle')) idle = -25; if (fast > 3.5 && say('fast', 50)) fast = -20; if (pops > 2.6 && say('win')) pops = 0; if (pals > 14 && say('pals', 60)) pals = -120; }, kill() { pops++; } };
}
