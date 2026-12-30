import { Gfx } from './gfx.js';
import { Game, PAINTS, IN } from './game.js';
import { WORLDS, BYID } from './worlds.js';
import { Sound } from './sound.js';
import { Haptic } from './haptic.js';
const $ = i => document.getElementById(i), q = new URLSearchParams(location.search), dbg = self.__DBG || {};
// язык: в Дуэте как в Дуэте, на его сайте по телефону, в артефакте русский
const DU = /(^|\.)duetplay\.app$/.test(location.hostname) || q.has('duet'), LANG = (() => { const u = q.get('lang'); if (u === 'ru' || u === 'en') return u; if (!DU) return 'ru'; let l; try { l = localStorage.getItem('duet-lang'); } catch {} return l === 'ru' || l === 'en' ? l : (navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en'; })(), tr = (a, b) => LANG === 'ru' ? a : b, num = v => Math.round(v).toLocaleString(LANG);
if (LANG !== 'ru') { document.documentElement.lang = 'en'; document.title = 'Hyperflow'; const N = { 0: ['Orbit', 'sunrise over the ocean'], 1: ['Nebula', 'cradle of stars'], 2: ['Megacity', 'towers above the mist'], 3: ['Rings', 'ice and gold'], 4: ['Star', 'edge of the corona'], 6: ['Black Hole', 'event horizon'], 8: ['Pulsar', 'beacon at the edge'], 9: ['Collision', 'two worlds on fire'], 10: ['Ship Graveyard', 'through the dead fleet'], 11: ['Supernova', 'last day of a star'], 12: ['Impact', 'the sky is falling'], 13: ['Moonbase', 'the great launch'], 14: ['Ice Moon', 'geysers under a giant'], 15: ['Comet', 'inside the emerald tail'], 16: ['Two Stars', 'the final spiral'] }; WORLDS.forEach(w => { [w.name, w.sub] = N[w.id] || [w.name, w.sub]; }); }
{ const t = { bg: ['Гонка', 'Race'], bf: ['Полёт', 'Free ride'], br: ['Продолжить', 'Resume'], bq: ['В меню', 'Menu'], ba: ['Ещё раз', 'Again'], bx: ['Меню', 'Menu'], lt: ['Зажигаю звёзды', 'Lighting the stars'], kmh: ['км/ч', 'km/h'], duet: ['← Дуэт', '← Duet'] }; for (const k in t) $(k).textContent = tr(...t[k]); document.querySelector('#menu h1').textContent = tr('ГИПЕРПОТОК', 'HYPERFLOW'); }
const mobile = matchMedia('(pointer:coarse)').matches; const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hyper_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hyper_' + k, JSON.stringify(v)); } catch {} } };
let gfx; try { gfx = new Gfx($('c'), { mobile, lite: store.get('lite2', 0), ...dbg }); } catch (e) { $('lt').textContent = tr('Этому браузеру не хватает WebGL 2. Открой игру в свежем Chrome.', 'This browser has no WebGL 2. Open the game in an up-to-date Chrome.'); throw e; }
const snd = new Sound(store.get('lvl', 2));
const hap = new Haptic(store.get('vib', 1)); let wt, nt2; const show = (i, v) => $(i).classList.toggle('on', v);
const ui = {
  note(t) { const e = $('nt'); e.textContent = t === 'clean' ? tr('Чисто! +нитро', 'Clean! +nitro') : t; e.classList.remove('go2'); void e.offsetWidth; e.classList.add('go2'); },
  world(w) { const e = $('wn'); e.children[0].textContent = w.name; e.children[1].textContent = w.sub; e.classList.add('on2'); clearTimeout(wt); wt = setTimeout(() => e.classList.remove('on2'), 2600); },
  pass(me) { if (me && performance.now() - (this.pd || -1e9) > 25000) { this.pd = performance.now(); moment('drama', 'win'); } },
  finish(r) {
    const b = store.get('best', 0), rec = !b || r.t < b; if (rec) store.set('best', r.t); this.r = r;
    if (NET) { tell({ k: 'fin', t: r.t, pos: r.pos }); duoEnd(); } else { $('ep').className = ''; $('ep').textContent = r.pos + tr(' место', ['', 'st', 'nd', 'rd'][r.pos] || 'th'); $('es').textContent = `${ft(r.t)}, ${tr('максимум', 'top speed')} ${num(r.top)} ${tr('км/ч', 'km/h')}${rec ? tr('. Новый рекорд!', '. New record!') : tr('. Рекорд ', '. Best ') + ft(b)}`; moment('end', r.pos === 1 ? 'win' : r.pos < 4 ? 'draw' : 'lose', 7 - r.pos); }
    const id = game.cid = Math.random(); setTimeout(() => { if (game.cid === id && game.fin) { show('hud', false); show('end', true); } }, 1500); },
};
const ft = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const game = new Game(gfx, snd, ui, hap); game.paint = store.get('paint', 0); game.camMode = store.get('cam', 0); let w0 = store.get('w0', 0); if (!BYID[w0]) w0 = WORLDS[0].id; { const nw = self.__DBG ? 0 : 13; if (nw && store.get('intro3', 0) && store.get('nw', 0) !== nw) { w0 = nw; store.set('nw', nw); store.set('w0', nw); } } let busy = false; self.__g = { game, gfx, ui };
if (dbg.w0 !== undefined) w0 = dbg.w0;
// ---- качество ----
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); if (!store.get('lite2', 0)) { store.set('lite2', 1); location.reload(); } else { $('load').style.display = 'grid'; $('load').classList.add('on'); $('lt').textContent = tr('Видеокарта сбросила игру. Открой страницу заново.', 'The graphics chip dropped the game. Open the page again.'); } });
// чёткость: стартуем с той, на которой игра уверенно шла в прошлый раз, и не опускаемся до видимых пикселей
const bMax = mobile ? 1.6e6 : 3.2e6, b0 = gfx.low ? 5e5 : mobile ? 1e6 : 1.7e6, bMin = gfx.low ? 3e5 : mobile ? 4.6e5 : 5e5;
let budget = dbg.budget || Math.min(bMax, Math.max(b0, store.get('sharp', 0))), acc = 0, cnt = 0, slow = 0, lastDrop = -99, bad = Infinity;
const fit = () => { const d = Math.min(devicePixelRatio || 1, 2.5); gfx.resize(Math.max(2, innerWidth * d), Math.max(2, innerHeight * d), budget); }; addEventListener('resize', fit); fit();
function tune(dt, now) {
  // не меряем, пока рисуется небо следующего мира и пока идёт ролик: эти кадры медленные не из-за чёткости
  if (dbg.budget || (gfx.job && !gfx.job.done) || game.intro) { acc = cnt = slow = 0; return; }
  acc += dt; if (++cnt < 45) return; const a = acc / cnt; acc = cnt = 0;
  if (a > .0212) { if (++slow < 2 || budget <= bMin) return; slow = 0; bad = Math.min(budget, gfx.w * gfx.h); budget = Math.max(bMin, bad * (a > .034 ? .7 : .84)); lastDrop = now; fit(); return; }
  slow = 0; if (a < .0185 && now - lastDrop > 6) { if (now - lastDrop > 45) bad = Infinity; const n = Math.min(bMax, budget * 1.15, bad * .93); if (n > budget * 1.03) { budget = n; fit(); } if (game.mode === 'race') store.set('sharp', budget); }
}
// ---- заставка ----
// Под роликом всё время идёт та же сцена в самой игре, кадр в кадр. Ролик растворяется в ней, и гонка просто продолжается.
const vid = $('iv'); let vOn = false, vT = 0; const MIX = [4.4, 4.93]; const PRE = 81 / 23.395; /* пролёты до метеорита есть только в ролике */ let VK = 1, V0 = -PRE; vid.muted = true;
// ролик вертикальный, при любой окраске один и тот же; на широком экране та же сцена идёт прямо из игры
async function introReady() { vOn = false; if (innerWidth / innerHeight > .8 || vid.error) return; try { vid.currentTime = 0; vOn = await Promise.race([vid.play().then(() => true), new Promise(r => setTimeout(r, 9000, false))]); } catch { vOn = false; } if (!vOn) vid.pause(); }
function introGo() { snd.intro(0, false); vT = vOn ? -PRE : 0; game.cover = vOn; vid.style.opacity = vOn ? 1 : 0; vid.style.display = vOn ? 'block' : 'none'; $('hud').style.opacity = 0; }
function introStep(dt) {
  // время задаёт ролик; если он запнулся или его нет, идём по своим часам
  const v = vOn && !vid.ended ? vid.currentTime * VK + V0 : null; vT += dt; if (v !== null) vT = Math.abs(v - vT) > .12 ? v : vT + (v - vT) * .15;
  game.cover = vOn; game.run(Math.max(0, vT)); snd.intro(vT + PRE, !!game.intro); if (vOn) { const q = Math.min(1, Math.max(0, (vT - MIX[0]) / (MIX[1] - MIX[0]))), o = 1 - q * q * (3 - 2 * q); vid.style.opacity = o; }
  if (!game.intro) { vOn = false; vid.pause(); vid.style.display = 'none'; $('hud').style.opacity = 1; ui.world(BYID[game.w0]); }
}
// ---- старт ----
async function bakeAll(i, slot, bar) { gfx.startBake(i, slot); const per = (dbg.tiles || 3) * Math.round((gfx.job.n * 256 / gfx.cube) ** 2 || 1); await new Promise(res => { const f = () => { const p = gfx.bakeStep(per); if (bar) bar.style.width = Math.round(p * 100) + '%'; p >= 1 ? res() : (dbg.fast ? setTimeout(f) : requestAnimationFrame(f)); }; f(); }); }
async function start(mode, w, net = null) {
  if (busy) return; if (NET && !net) leave(); if (net) NET = net; pause(false); if (mode === 'menu') { game.paint = store.get('paint', 0); mark(); } hap.stop(); busy = true; const L = $('load'), need = gfx.have !== w; running = false;
  if (need) { L.style.display = 'grid'; L.classList.add('on'); L.classList.remove('hd'); await bakeAll(w, gfx.cur, L.querySelector('i')); }
  const it = mode === 'race' && w === 0 && !net; game.setup(mode, w, it, net); if (it) { store.set('intro3', 1); await introReady(); } gfx.have = -1; game.nextBake(); if (mode === 'menu') { gfx.have = w; }
  show('menu', mode === 'menu'); show('end', false); show('hud', mode !== 'menu'); $('pos').style.display = $('pr').style.display = $('tm').style.display = mode === 'race' ? '' : 'none'; $('cd').textContent = '';
  L.classList.add('hd'); setTimeout(() => { if (L.classList.contains('hd')) { L.classList.remove('on'); L.style.display = 'none'; } }, 600); running = true; last = performance.now(); busy = false; snd.mode(mode);
  if (it) introGo(); else { snd.intro(0, false); vOn = false; vid.pause(); vid.style.display = 'none'; $('hud').style.opacity = 1; }
  state(); lobby(); if (it) game.cid = 0; else if (net) { game.cid = 0; $('cd').textContent = ''; ui.note(tr('Ждём напарника', 'Waiting for your partner')); } else if (mode === 'race') countdown(); else if (mode === 'fly') ui.world(BYID[w]);
}
function countdown() { const c = $('cd'), id = game.cid = Math.random(); let n = 3; const t = () => { if (game.cid !== id || game.mode !== 'race') return; if (paused) { setTimeout(t, 200); return; } if (n > 0) { c.textContent = n; snd.play('tick', .8); hap.ev('tick'); n--; setTimeout(t, 850); } else { c.textContent = tr('ГАЗ!', 'GO!'); snd.play('go', 1); hap.ev('go'); game.launch = 1; game.shake = .8; setTimeout(() => { if (game.cid === id) c.textContent = ''; }, 700); setTimeout(() => { if (game.cid === id && game.mode === 'race') ui.world(BYID[game.w0]); }, 1300); } }; t(); }
// ---- цикл ----
// ---- пауза: на экране гонки одна кнопка, всё остальное здесь ----
let paused = false; function pause(v, far) { if (v && (busy || game.mode === 'menu' || game.fin || game.intro || (NET && !game.launch))) return; if (NET && v !== paused && game.launch) { if (v) NET.hold = NET.T(); else if (!far) NET.t0 = NET.now() - NET.hold; const h = NET.hold; if (!v) NET.hold = null; if (!far) tell({ k: 'pa', v, t0: NET.t0, h }); } paused = v; show('pau', v); snd.hush(v); if (v) { hap.stop(); pts.clear(); for (const k in keys) keys[k] = 0; kx(); } last = performance.now(); }
let skip = 0, odd = false, running = false, last = performance.now(), hudT = 0;
function frame(now) {
  requestAnimationFrame(frame); if (!running || paused || document.hidden || dbg.manual) { last = now; return; }
  const raw = (now - last) / 1000; last = now; let dt = Math.min(.05, Math.max(.001, raw)); if (raw < .2) tune(raw, now / 1000);
  // вдвоём медленный телефон не должен ехать медленнее: длинный кадр считаем в два-три шага
  if (NET && raw > .05) { for (let k = Math.min(5, Math.ceil(raw / .05) - 1); k > 0; k--) { game.step(.05); gfx.has = false; } }
  tick(dt);
}
function tick(dt) { if (game.intro) introStep(dt); else game.step(dt); if (gfx.job && !gfx.job.done && (dt < .022 || (odd = !odd))) gfx.bakeStep(1); 
  // под непрозрачным роликом игра почти не рисует (раз в 12 кадров для прогрева), вся мощность достаётся ролику
  const hid = game.intro && vOn && vT < MIX[0] - .55; if (hid && (skip = (skip + 1) % 12)) { gfx.has = false; } else { if (hid) gfx.has = false; gfx.render(game.view(dt)); shoot(); } if (NET) duoTick(dt); snd.step(game, dt); hap.step(game); if ((hudT -= dt) < 0) { hudT = .05; hud(); } }
self.__tick = tick;
const pn = $('pn'), sb = $('spd').children[0], ni = $('nb').children[0], pi = $('pr').children[0], tm = $('tm');
function hud() { if (game.mode === 'menu') return; sb.textContent = Math.round(game.v * 3.6).toLocaleString(LANG); ni.style.transform = `scaleX(${game.nit / 100})`; $('nb').classList.toggle('f', game.nOn); if (game.race) { pn.textContent = game.fpos || 8; pi.style.width = Math.min(100, game.s / game.raceLen * 100) + '%'; tm.textContent = ft(game.t); if (NET) duoHud(); } }
// ---- ввод ----
const keys = {}; const kx = () => { game.inp.x = ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0); };
addEventListener('keydown', e => { keys[e.code] = 1; snd.wake(); if (/Arrow|Space/.test(e.code) && game.mode !== 'menu') e.preventDefault(); if (e.code === 'KeyC') camB(); if (e.code === 'Escape' && game.mode !== 'menu') pause(!paused); kx(); }); addEventListener('keyup', e => { keys[e.code] = 0; kx(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; kx(); });
const cw = () => game.wAt(game.wi).id; const pts = new Map(); const cv = $('c');
cv.addEventListener('pointerdown', e => { snd.wake(); pts.set(e.pointerId, e.clientX); try { cv.setPointerCapture(e.pointerId); } catch {} });
cv.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (o === undefined) return; pts.set(e.pointerId, e.clientX); if (pts.keys().next().value === e.pointerId) game.inp.drag += (e.clientX - o) / Math.min(innerWidth, 620) * 27; });
const up = e => { pts.delete(e.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('contextmenu', e => e.preventDefault());
const lab = () => { $('bc').textContent = tr('Камера: ', 'Camera: ') + [tr('близко', 'close'), tr('далеко', 'far'), tr('с капота', 'hood')][game.camMode]; $('bs').textContent = tr('Звук: ', 'Sound: ') + [tr('выключен', 'off'), tr('без музыки', 'no music'), tr('с музыкой', 'with music')][snd.lv]; $('bv').textContent = tr('Отдача: ', 'Vibration: ') + [tr('выключена', 'off'), tr('включена', 'on')][hap.lv]; }; lab();
function camB() { game.camMode = (game.camMode + 1) % 3; store.set('cam', game.camMode); lab(); }
$('bc').onclick = camB; $('bs').onclick = () => { snd.toggle(); store.set('lvl', snd.lv); lab(); }; $('bv').onclick = () => { hap.lv = hap.lv ? 0 : 1; store.set('vib', hap.lv); lab(); hap.stop(); hap.ev('dodge'); };
$('bm').onclick = () => pause(true); $('br').onclick = () => pause(false); $('bq').onclick = () => start('menu', cw());
$('bg').onclick = () => { snd.wake(); start('race', w0); }; $('bf').onclick = () => { snd.wake(); start('fly', w0); }; $('ba').onclick = () => { snd.wake(); if (NET) ready(true); else start('race', w0); }; $('bx').onclick = () => start('menu', w0);
$('hp').textContent = mobile ? tr('Веди пальцем влево и вправо. Полоса заполнится, и нитро включится само', 'Slide your finger left and right. When the bar fills up, nitro kicks in by itself') : tr('Стрелки или мышь: руль. Нитро включается само. C: камера, Esc: пауза', 'Arrows or mouse to steer. Nitro is automatic. C: camera, Esc: pause');
const css = c => `rgb(${c.map(v => Math.round(255 * Math.pow(Math.min(1, v), .4545))).join()})`;
PAINTS.forEach((p, i) => { const b = document.createElement('button'); b.style.background = `linear-gradient(135deg,${css(p.c)} 0 58%,${css(p.a)} 58%)`; b.setAttribute('aria-label', p.n); b.onclick = () => { game.paint = i; store.set('paint', i); mark(); snd.play('click', .5); if (P2.in) hello(1); }; $('pts').append(b); });
WORLDS.forEach(w => { const i = w.id; const b = document.createElement('button'); b.textContent = w.name; b.style.setProperty('--c1', w.cols[0]); b.style.setProperty('--c2', w.cols[1]); b.onclick = () => { if (busy || w0 === i) return; w0 = i; store.set('w0', i); mark(); snd.play('click', .5); if (P2.in) tell({ k: 'w', w: i }); start('menu', i); }; $('wl').append(b); });
function mark() { [...$('pts').children].forEach((b, i) => b.classList.toggle('s', i === game.paint)); [...$('wl').children].forEach((b, n) => { const i = WORLDS[n].id; b.classList.toggle('s', i === w0); if (i === w0) $('wl').scrollLeft = b.offsetLeft - ($('wl').clientWidth - b.offsetWidth) / 2; }); }
// ---- вдвоём через Дуэт: игра открыта поверх него, ходы идут по его связи ----
const BR = parent !== window && q.get('duet') === '1', post = o => { if (BR) parent.postMessage(o, location.origin); }, tell = m => post({ duet: 'send', m });
const P2 = { on: false, name: '', host: false, in: false, rdy: false, my: false, paint: 0, off: 0, sm: [] }; var NET = null, sendT = 0, stT = '', bootWait = null;
const clk = () => performance.now() / 1000, hostNow = () => clk() + (P2.host ? 0 : P2.off); // общие часы: часы ведущего
const who = () => P2.name || tr('Напарник', 'Partner');
function moment(kind, result, mine = 0) { post({ duet: 'moment', kind, result, mine, race: true }); }
function state() { const st = game.mode === 'menu' ? 'menu' : NET ? 'net' : 'solo'; if (st !== stT) post({ duet: 'state', st: stT = st }); }
function hello(re) { tell({ k: 'h', p: game.paint, r: P2.my, w: w0, re: re ? 1 : 0 }); }
function sync(n = 4) { if (P2.host) return; for (let i = 0; i < n; i++) setTimeout(() => tell({ k: 't', a: clk() }), i * 160); }
function lobby() {
  const f = !P2.on, can = BR || /(^|\.)duetplay\.app$/.test(location.hostname); $('duo').hidden = !can; $('menu').classList.toggle('two', !f); $('bg').textContent = f ? tr('Гонка', 'Race') : tr('Один', 'Solo'); $('hp').hidden = !f;
  $('b2').textContent = f ? tr('Позвать друга', 'Invite a friend') : !P2.in ? tr('Позвать в гонку', 'Call to the race') : P2.my ? tr('Ждём второго', 'Waiting') : tr('Гонка вдвоём', 'Race together');
  $('pt').textContent = f ? '' : !P2.in ? who() + tr(': ещё не в игре', ' is not in the game yet') : P2.rdy ? who() + tr(' уже на старте', ' is on the grid') : who() + tr(' выбирает цвет', ' is choosing a colour');
  if (NET && game.fin) { $('ba').textContent = P2.my ? tr('Ждём второго', 'Waiting') : tr('Ещё раз', 'Again'); }
}
function ready(v) { if (!P2.in) { post({ duet: 'invite' }); $('pt').textContent = tr('Позвали, ждём', 'Invited, waiting'); return; } P2.my = v ?? !P2.my; hello(1); lobby(); go2(); }
function go2() { if (!(P2.host && P2.in && P2.my && P2.rdy) || busy) { if (busy && P2.host && P2.my && P2.rdy) setTimeout(go2, 300); return; } const m = { k: 'prep', seed: Math.random() * 1e9 | 0, w: w0 }; tell(m); prep(m); }
async function prep(m) {
  P2.my = P2.rdy = false; while (busy) await new Promise(f => setTimeout(f, 100)); if (!P2.on) return; snd.wake(); sync(5);
  const n = { seed: m.seed, host: P2.host, paint: P2.paint, name: who(), t0: Infinity, hold: null, now: hostNow, T() { return this.hold ?? (this.t0 === Infinity ? 0 : hostNow() - this.t0); }, ok: 0, end: null };
  if (NET) NET = null; await start('race', m.w, n); if (NET !== n) return; if (P2.host) okGo(1); else tell({ k: 'ok' });
}
function okGo(b) { if (!NET || !P2.host) { return; } NET.ok |= b; if (NET.ok !== 3) return; const t = hostNow() + 3; tell({ k: 'go', t }); count(t); }
// отсчёт по общим часам: у обоих «ГАЗ» в один момент
function count(t) { const n = NET, c = $('cd'); if (!n) return; n.t0 = t; let k = 4; const f = () => { if (NET !== n || game.mode !== 'race') return; const left = t - hostNow(), z = Math.ceil(left / .85); if (left <= .005) { c.textContent = tr('ГАЗ!', 'GO!'); snd.play('go', 1); hap.ev('go'); game.launch = 1; game.shake = .8; sendT = 0; setTimeout(() => { if (NET === n) c.textContent = ''; ui.world(BYID[game.w0]); }, 900); return; } if (z < k && z <= 3) { k = z; c.textContent = z; snd.play('tick', .8); hap.ev('tick'); } setTimeout(f, Math.min(40, Math.max(4, left * 1000))); }; f(); }
function duoTick(dt) { if (!game.launch || !game.net) return; if ((sendT -= dt) <= 0) { sendT = .066; tell({ k: 's', ...game.snap() }); } if ((NET.st = (NET.st || 5) - dt) < 0) { NET.st = 5; sync(1); }
  const r = game.riv[0], ds = r.s - game.s, e = $('tag'); let on = ds > 5 && ds < 900; if (on) { const p = game.pt(ds, r.th, 2.7 + (game.tr.air(r.s)?.h || 0), duoTick.v ||= gfx.cam.position.clone()).project(gfx.cam); on = p.z < 1 && Math.abs(p.x) < .95 && Math.abs(p.y) < .9; if (on) e.style.transform = `translate(${((p.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - p.y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; } e.style.display = on && !game.fin ? 'block' : 'none'; if (on && e.textContent !== NET.name) e.textContent = NET.name; }
function duoHud() { const r = game.riv[0]; if (!game.net) return; const d = Math.round(r.s - game.s); $('mt').textContent = game.fin ? '' : `${NET.name}: ${Math.abs(d) < 4 ? tr('рядом', 'side by side') : Math.abs(d) + tr(' м ', ' m ') + (d > 0 ? tr('впереди', 'ahead') : tr('позади', 'behind'))}`; const u = $('pr').children[1]; u.style.display = 'block'; u.style.left = Math.min(98, Math.max(0, r.s / game.raceLen * 100)) + '%'; }
function duoEnd() { const r = ui.r, o = NET?.end; if (!NET || !r || !game.fin) return; const win = !o || r.t <= o.t; $('ep').className = 'w'; $('ep').textContent = win ? tr('Победа!', 'You win!') : who() + tr(' быстрее', ' wins'); $('es').textContent = `${ft(r.t)}, ${r.pos}${tr('-е место', ['', 'st', 'nd', 'rd'][r.pos] || 'th')}. ${who()}: ${o ? ft(o.t) : tr('ещё едет', 'still racing')}`; lobby(); if (!NET.told) { NET.told = 1; moment('end', win ? 'win' : 'lose', 7 - r.pos); } }
function clearDuo() { $('mt').textContent = ''; $('tag').style.display = $('pr').children[1].style.display = 'none'; $('ba').textContent = tr('Ещё раз', 'Again'); }
function leave() { if (!NET) return; NET = null; P2.my = P2.rdy = false; clearDuo(); tell({ k: 'out' }); }
// напарник вышел или пропал: едем дальше с ботами
function gone(t) { P2.rdy = false; if (NET) { const run = game.launch && !game.fin; NET = null; clearDuo(); if (paused) pause(false); if (run) { game.alone(); ui.note(t); state(); } else if (!game.fin) start('menu', w0); } lobby(); }
function netMsg(m) {
  if (!m) return; const k = m.k;
  if (k === 'h') { const was = P2.in; P2.in = true; P2.paint = m.p | 0; P2.rdy = !!m.r; if (!m.re || !was) { hello(1); sync(); } if (!was && !P2.host && !busy && game.mode === 'menu' && BYID[m.w] && m.w !== w0) setW(m.w); lobby(); go2(); }
  if (k === 't') tell({ k: 'T', a: m.a, b: clk() }); if (k === 'T') { const n = clk(), rtt = n - m.a; P2.sm = [...(P2.sm || []), [rtt, m.b - (m.a + n) / 2]].slice(-12); P2.off = P2.sm.reduce((x, y) => y[0] < x[0] ? y : x)[1]; }
  if (k === 'w' && BYID[m.w]) { if (game.mode === 'menu') setW(m.w); else w0 = m.w; }
  if (k === 'prep') prep(m); if (k === 'ok') okGo(2); if (k === 'go') count(m.t);
  if (k === 's' && NET && game.net) game.apply(m);
  if (k === 'pa' && NET) { if (m.v) { pause(true, 1); NET.hold = m.h; } else { NET.t0 = m.t0; pause(false, 1); } }
  if (k === 'fin' && NET) { NET.end = m; if (game.fin) duoEnd(); else ui.note(who() + tr(': финиш!', ' has finished!')); }
  if (k === 'out') { if (m.g) P2.in = false; gone(who() + tr(': выход из гонки', ' has left the race')); }
}
async function setW(w) { w0 = w; store.set('w0', w); mark(); while (busy) await new Promise(f => setTimeout(f, 120)); if (w0 === w && game.mode === 'menu') start('menu', w); }
addEventListener('message', e => { if (!BR || e.origin !== location.origin || e.source !== parent || !e.data) return; const d = e.data;
  if (d.duet === 'peer') { const was = P2.on; P2.on = !!d.on; P2.name = String(d.name || '').slice(0, 16); P2.host = !!d.host; if (!P2.on) { P2.in = P2.my = false; P2.sm = []; if (was) gone(tr('Связь пропала, едем дальше', 'Connection lost, race on')); } else if (!was) hello(); lobby(); bootWait?.(); }
  if (d.duet === 'msg') try { netMsg(d.m); } catch (x) { console.error(x); }
  if (d.duet === 'tomenu' && !NET && game.mode !== 'menu') start('menu', w0); });
$('b2').onclick = () => { snd.wake(); if (P2.on) ready(); else if (BR) post({ duet: 'share' }); else location.href = '/?hyper=1'; };
if (DU) { document.body.classList.add('dt'); $('duet').hidden = false; $('duet').onclick = () => { hap.stop(); if (BR) post({ duet: 'close' }); else location.href = '/'; }; new MutationObserver(() => { $('duet').hidden = !$('menu').classList.contains('on'); }).observe($('menu'), { attributes: true }); }
// снимки и видеоролики Дуэта берут кадр отсюда; пока никто не просит, ничего не копируем
const cap = { t: 0, l: 0, c: null }; function grab() { cap.t = performance.now() + 700; if (!cap.c) { cap.c = document.createElement('canvas'); cap.c.width = cap.c.height = 2; } return cap.c; }
function shoot() { const n = performance.now(); if (n > cap.t || n - cap.l < 95) return; cap.l = n; const g = $('c'), k = Math.min(1, 640 / Math.max(g.width, g.height)), w = Math.round(g.width * k), h = Math.round(g.height * k); if (cap.c.width !== w || cap.c.height !== h) { cap.c.width = w; cap.c.height = h; } cap.c.getContext('2d').drawImage(g, 0, 0, w, h); }
self.game = { grab }; self.__d = { P2, get NET() { return NET; }, get w0() { return w0; } };
// ---- запуск ----
if (!store.get('intro3', 0)) game.paint = 0; mark(); lobby(); self.__start = start; requestAnimationFrame(frame);
if (!dbg.hold) (async () => { post({ duet: 'ready' }); if (BR) await Promise.race([new Promise(f => { bootWait = f; }), new Promise(f => setTimeout(f, 600))]); const first = !store.get('intro3', 0) && !P2.on; await start(first ? 'race' : 'menu', first ? 0 : w0); mark(); })();
