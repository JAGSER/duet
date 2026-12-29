// Звук: петли двигателя, форсажа и ветра следуют за скоростью, события из набора сэмплов, музыка отдельной петлёй
const NAMES = ['eng', 'fire', 'wind', 'pass', 'ring', 'boost', 'orb', 'portal', 'smash', 'bump', 'tick', 'go', 'click', 'win', 'music', 'intro'];
export class Sound {
  constructor(lv) { this.lv = lv; this.on = lv > 0; // 2 всё, 1 без музыки, 0 тишина
    this.b = {}; this.raw = {}; this.m = 'menu'; this.ready = false; NAMES.forEach(n => { this.raw[n] = fetch('snd/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); }); }
  // звук запускается только после касания
  wake() {
    if (this.x) { if (this.x.state === 'suspended') this.x.resume().catch(() => {}); return; }
    const X = self.AudioContext || self.webkitAudioContext; if (!X) return;
    const x = this.x = new X(); this.out = x.createGain(); this.out.gain.value = this.on && !this.q ? 1 : 0; const c = x.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; this.out.connect(c); c.connect(x.destination);
    document.addEventListener('visibilitychange', () => { document.hidden ? x.suspend() : x.resume(); });
    NAMES.forEach(async n => { const r = await this.raw[n]; if (!r) return; try { this.b[n] = await x.decodeAudioData(r); } catch { return; } if (n === 'eng' || n === 'fire' || n === 'wind' || n === 'music') this.loop(n); });
  }
  loop(n) { const x = this.x, s = x.createBufferSource(), g = x.createGain(), f = x.createBiquadFilter(); s.buffer = this.b[n]; s.loop = true; if (n === 'music') { const o = s.buffer.duration > 60.02 ? 1105 / 44100 : 0; s.loopStart = o; s.loopEnd = o + 60; } f.type = 'lowpass'; f.frequency.value = 18000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(); (this.l ||= {})[n] = { s, g, f }; }
  toggle() { this.lv = (this.lv + 2) % 3; this.on = this.lv > 0; this.wake(); this.vol(); }
  vol() { if (this.x) this.out.gain.setTargetAtTime(this.on && !this.q ? 1 : 0, this.x.currentTime, .05); }
  hush(q) { this.q = q; this.vol(); }
  play(n, v = 1, r = 1) { const b = this.b[n]; if (!b || !this.on || (this.b.intro && this.duck < .5)) return; const x = this.x, s = x.createBufferSource(), g = x.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = v * .7; s.connect(g); g.connect(this.out); s.start(); }
  mode(m) { this.m = m; }
  // звук заставки: идёт по времени ролика; если касание было позже, вступает с нужного места
  intro(t, on) {
    const x = this.x, b = this.b.intro; this.duck = on ? Math.max(0, Math.min(1, (t - 7.7) / .75)) : 1;
    if (!on) { if (this.iv) { const v = this.iv; this.iv = null; v.g.gain.setTargetAtTime(0, x.currentTime, .12); v.s.stop(x.currentTime + .8); } return; }
    if (!x || !b || !this.on || x.state !== 'running') return;
    const dr = this.iv ? x.currentTime - this.iv.t0 - t : 9; if (Math.abs(dr) < .18 || t > b.duration - .1) return;
    if (this.iv) { this.iv.g.gain.setTargetAtTime(0, x.currentTime, .02); this.iv.s.stop(x.currentTime + .15); }
    const s = x.createBufferSource(), g = x.createGain(); s.buffer = b; g.gain.setValueAtTime(0, x.currentTime); g.gain.linearRampToValueAtTime(1, x.currentTime + .03); s.connect(g); g.connect(this.out); s.start(0, Math.max(0, t)); this.iv = { s, g, t0: x.currentTime - t };
  }
  step(G) {
    if (!this.l) return; const t = this.x.currentTime, dk = this.b.intro ? this.duck ?? 1 : 1, set = (n, g, r, f) => { const l = this.l[n]; if (!l) return; g *= n === 'music' ? .5 + .5 * dk : dk; l.g.gain.setTargetAtTime(g, t, .09); if (r) l.s.playbackRate.setTargetAtTime(r, t, .09); if (f) l.f.frequency.setTargetAtTime(f, t, .12); };
    const v = Math.min(1.3, G.v / 450), menu = this.m === 'menu', tb = G.f0.tb;
    set('eng', menu ? .10 : .20 + .12 * v, .62 + .75 * v + .22 * G.boost, 500 + 3800 * v + 1500 * tb); set('fire', menu ? .02 : .05 + .34 * G.boost, .85 + .5 * G.boost); set('wind', menu ? .08 : .05 + .26 * v * v + .18 * G.airK, .8 + .6 * v, 1200 + 6000 * v * (1 - .45 * tb));
    set('music', this.lv < 2 ? 0 : (menu ? .30 : .44), 0, menu ? 1500 : (G.nOn ? 18000 : 9000 + 7000 * v));
  }
}
