// Вибрация одной сплошной волной. Мотор умеет только «вкл/выкл», поэтому крутим его частыми короткими импульсами
// (примерно 55 раз в секунду, пауз рука не различает), а силу меняем долей включения. Толчков нет: всё нарастает и спадает плавно.
// Событие: [сила, нарастание мс, удержание мс, спад мс]
const E = {
  tick: () => [.30, 60, 40, 160], go: () => [.75, 260, 260, 900], nitro: () => [.42, 140, 60, 500], pad: () => [.60, 200, 120, 650],
  orb: c => [.16 + Math.min(6, c) * .03, 30, 20, 110], dodge: () => [.45, 90, 60, 380], pass: () => [.26, 90, 20, 200], ring: () => [.20, 70, 10, 190], tube: () => [.24, 180, 60, 420],
  portal: () => [.85, 180, 160, 1100], land: () => [.42, 70, 40, 380], smash: () => [.70, 30, 70, 420], bump: () => [.36, 35, 30, 200], win: () => [.80, 350, 500, 1200],
};
const PER = 18, ON = 6, OFF = 4, LONG = 860, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export class Haptic {
  constructor(lv) { this.lv = lv ? 1 : 0; // 1 мягкая, 0 выключена
    this.ev0 = []; this.base = 0; this.rate = 2; this.deep = .3; this.ph = 0; this.tp = 0; this.end = 0; this.sent = 0; this.at = 0; this.live = false; }
  // сила в момент t: ровный гул скорости, лёгкая быстрая рябь на нём и всплески событий
  level(t) {
    let v = this.base * (1 + this.deep * Math.sin(this.ph + (t - this.tp) * .001 * this.rate * 6.2832));
    for (const [t0, a, up, hold, dn] of this.ev0) { const x = t - t0; if (x < 0) continue; const k = x < up ? sm(x / up) : x < up + hold ? 1 : 1 - sm((x - up - hold) / dn); v += a * k * (1 - v * .5); }
    return Math.min(1, v) * .6;
  }
  emit(t) {
    const p = []; let x = 0, any = 0; while (x < LONG && p.length < 98) {
      const v = this.level(t + x); if (v < .02) { if (!p.length) { p.push(1, PER - 1); } else p[p.length - 1] += PER; x += PER; continue; }
      const on = Math.round(ON + v * (PER - ON - OFF)); p.push(on, PER - on); x += PER; any = 1;
    }
    if (!any) { if (this.end > t) this.stop(); this.end = 0; return; }
    try { navigator.vibrate?.(p); } catch {} this.at = t; this.end = t + x; this.sent = this.level(t);
  }
  // машина оторвалась от трассы: мотор молчит до касания
  fly(on) { if (on === !!this.mute) return; this.mute = on; if (on) { this.ev0 = []; this.base = this.b0 = 0; this.stop(); } }
  ev(n, a = 0) { if (!this.lv || this.mute) return; const t = performance.now(), e = E[n](a); this.ev0 = this.ev0.filter(q => t < q[0] + q[2] + q[3] + q[4]); if (this.ev0.length > 5) this.ev0.shift(); this.ev0.push([t, ...e]); this.emit(t); }
  step(G) {
    if (!this.lv) return; const t = performance.now(), on = (G.mode === 'race' || G.mode === 'fly') && !document.hidden;
    if (!on) { if (this.live) { this.live = false; this.mute = false; this.base = 0; this.ev0 = []; this.stop(); } return; } this.live = true; if (this.mute) return;
    const sp = Math.min(1, G.v / 560), left = G.bounds[G.wi + 1] - G.s, near = left > 0 && left < 900 ? (1 - left / 900) ** 2 : 0;
    // фаза ряби копится, чтобы смена её частоты не давала рывков
    this.ph = (this.ph + (t - this.tp) * .001 * this.rate * 6.2832) % 6.2832; this.tp = t;
    const b = G.launch ? .05 + .15 * sp + .30 * (G.nOn ? 1 : 0) + .10 * Math.max(0, G.boost - .15) + .05 * G.f0.tb + .28 * near + .32 * G.dang : 0;
    this.base += (b - this.base) * .12; this.rate = 1.6 + 2.6 * sp + 2.2 * G.f0.tb + (G.nOn ? 2.5 : 0) + 4 * G.dang; this.deep = .30 + .15 * G.f0.tb;
    // новую волну ставим заранее, до конца прошлой, либо когда сила заметно ушла от запланированной
    if (t > this.end - 110 || (t - this.at > 240 && Math.abs(this.base - (this.b0 || 0)) > .07)) { this.b0 = this.base; this.emit(t); }
  }
  stop() { this.end = 0; try { navigator.vibrate?.(0); } catch {} }
}
