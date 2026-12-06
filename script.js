'use strict';
const DISHES = ['Arroz primavera','Macarronese','Farofa caseira','Lombo recheado','Chester','Salada fria','Torta de limão','Pudim 1','Pudim 2','Mousse de maracujá','Cesta de frutas natalina','Pratos frios'];
const COLORS = ['#e8453c','#e07b00','#c99a00','#3f9b43','#12805c','#0089b8','#3d5afe','#7e57c2','#c2188a','#d9534f','#8d6e63','#1f9a8f'];
const SPIN_MS = 5400;

// Dados do projeto Firebase
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDlFrbkV5SYkRGAV7IbfTRZKzgvx92CwHM',
  authDomain: 'sorteio-bdc1c.firebaseapp.com',
  databaseURL: 'https://sorteio-bdc1c-default-rtdb.firebaseio.com',
  projectId: 'sorteio-bdc1c'
};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = i => String(i).padStart(2, '0');
const who = p => p.names.join(' e ');
const tab = Math.random().toString(36).slice(2);

let db = false, fbdb = null, picksRef = null, picks = [], loaded = false, spinning = false, rot = 0, dupOk = false, lastNew = null, timer = null, sound = true;
const draft = ['', ''];

function rnd(n) {
  const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= lim);
  return a[0] % n;
}
const revealed = p => Date.now() >= p.revealAt;
const sorted = () => [...picks].sort((a, b) => a.ts - b.ts);
const namesOk = () => draft[0].trim() !== '' && draft[1].trim() !== '';
const wheelList = () => DISHES.map((d, i) => ({ d, i })).filter(o => !picks.some(p => p.dishIdx === o.i && revealed(p)));
const note = (t, ok) => { const n = $('#note'); n.innerHTML = t ? `<div class="msg ${ok ? 'ok' : ''}">${t}</div>` : ''; };
const setMsg = t => { $('#msg').innerHTML = t ? `<div class="msg">${t}</div>` : ''; };

/* ---------- TELA ---------- */
function syncBtn() {
  const busy = picks.some(p => !revealed(p));
  const b = $('#spin');
  b.disabled = spinning || !db || !loaded || busy || !namesOk();
  b.textContent = spinning ? 'GIRANDO…' : busy ? 'OUTRA DUPLA ESTÁ GIRANDO…' : 'GIRAR ROLETA';
}

function renderLive() {
  const ps = sorted(), rv = ps.filter(revealed), fin = rv.length >= 12;
  $('#stats').innerHTML = `<div class="stat"><b>${rv.length}</b><span>duplas já sortearam</span></div><div class="stat"><b>${12 - rv.length}</b><span>duplas faltam</span></div><div class="stat"><b>${12 - rv.length}</b><span>pratos disponíveis</span></div>`;
  $('#fin').classList.toggle('hidden', !fin);
  $('#play').classList.toggle('hidden', fin);
  $('#dnum').textContent = 'Dupla ' + pad(Math.min(ps.length + 1, 12)) + ': digitem os seus nomes';
  $('#rows').innerHTML = [...Array(12).keys()].map(i => {
    const p = ps[i], done = p && revealed(p);
    return `<tr class="${lastNew === i ? 'new' : ''}"><td>Dupla ${pad(i + 1)}</td><td>${p ? esc(who(p)) : '-'}</td>
      <td>${done ? '<b>' + esc(p.dish) + '</b>' : p ? 'Girando…' : 'Aguardando'}</td>
      <td><span class="tag ${done ? 'c' : 'w'}">${done ? 'Concluído' : p ? 'Em andamento' : 'Pendente'}</span></td></tr>`;
  }).join('');
  const act = ps.findIndex(p => !revealed(p)), last = rv.length - 1;
  $('#result').innerHTML = act >= 0
    ? `<div class="res"><div>Vez da</div><div class="big">Dupla ${pad(act + 1)}</div><div>${esc(who(ps[act]))}</div><div>Girando a roleta…</div></div>`
    : last >= 0 ? `<div class="res"><div>Última dupla sorteada</div><div class="big">Dupla ${pad(last + 1)}</div><div>${esc(who(rv[last]))}</div><div>recebeu o prato</div><div class="big">🍽️ ${esc(rv[last].dish)}</div></div>`
    : `<div class="res">Digite os nomes e clique em <b>GIRAR ROLETA</b>.</div>`;
  syncBtn();
}

function refresh() {
  if (spinning) return;
  renderLive(); drawWheel();
  clearTimeout(timer);
  const next = picks.filter(p => !revealed(p)).map(p => p.revealAt);
  if (next.length) timer = setTimeout(refresh, Math.max(80, Math.min(...next) - Date.now() + 80));
}

/* ---------- ROLETA ---------- */
function drawWheel() {
  const cv = $('#wheel'), c = cv.getContext('2d'), W = 800, R = 390, list = wheelList(), n = list.length;
  c.clearRect(0, 0, W, W);
  if (!n) return;
  const arc = Math.PI * 2 / n;
  c.save(); c.translate(W/2, W/2);
  list.forEach((o, i) => {
    const s = -Math.PI/2 + i*arc;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, s, s + arc); c.closePath();
    c.fillStyle = COLORS[o.i % 12]; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
    c.save(); c.rotate(s + arc/2); c.textAlign = 'right'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 4;
    let sz = 32, t = o.d; const maxW = R - 90;
    c.font = '700 ' + sz + 'px system-ui,sans-serif';
    while (c.measureText(t).width > maxW && sz > 18) { sz -= 2; c.font = '700 ' + sz + 'px system-ui,sans-serif'; }
    if (c.measureText(t).width > maxW) { while (c.measureText(t + '…').width > maxW && t.length > 3) t = t.slice(0, -1); t = t.trim() + '…'; }
    c.fillText(t, R - 26, sz / 3); c.restore();
  });
  c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.lineWidth = 14; c.strokeStyle = '#fff'; c.stroke();
  c.restore();
}

const norm = s => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
function repeated(names, ps) {
  const used = ps.flatMap(p => p.names.map(norm));
  return names.filter((n, i) => used.includes(norm(n)) || (i === 1 && norm(n) === norm(names[0])));
}
const dupMsg = d => 'O nome ' + d.map(esc).join(', ') + ' já participou do sorteio ou está repetido. Cada pessoa só pode sortear uma vez. Se for outra pessoa com o mesmo nome, digite o nome completo.';

async function trySpin() {
  if (spinning || !db || !namesOk()) return;
  const names = draft.map(n => n.trim());
  if (repeated(names, picks).length) { setMsg(dupMsg(repeated(names, picks))); return; }
  setMsg(''); spinning = true; syncBtn();
  let got = false;
  try {
    // só uma dupla por vez: reserva a vez e confere tudo de novo com os dados mais recentes
    const lock = await fbdb.ref('lock').transaction(cur => (cur && cur.until > Date.now()) ? undefined : { until: Date.now() + 7000, by: tab });
    if (!lock.committed) { spinning = false; setMsg('Outra dupla está girando agora. Aguarde alguns segundos e tente de novo.'); syncBtn(); return; }
    got = true;
    const val = (await picksRef.once('value')).val() || {}, list = Object.values(val), taken = list.map(p => p.dishIdx);
    if (list.some(p => p.revealAt > Date.now())) { spinning = false; setMsg('Outra dupla está girando agora. Aguarde alguns segundos e tente de novo.'); syncBtn(); return; }
    const d = repeated(names, list);
    if (d.length) { spinning = false; setMsg(dupMsg(d)); syncBtn(); return; }
    const free = DISHES.map((_, i) => i).filter(i => !taken.includes(i));
    if (!free.length) { spinning = false; refresh(); return; }
    const pick = free[rnd(free.length)], ts = Date.now();
    const rec = { dishIdx: pick, dish: DISHES[pick], names, ts, revealAt: ts + SPIN_MS };
    const res = await picksRef.child(String(pick)).transaction(cur => cur ? undefined : rec);
    if (!res.committed) { spinning = false; setMsg('Esse prato acabou de ser sorteado por outra dupla. Tente de novo.'); syncBtn(); return; }
    const n = taken.length + 1;
    $('#result').innerHTML = `<div class="res"><div>Vez da</div><div class="big">Dupla ${pad(n)}</div><div>${esc(names.join(' e '))}</div><div>Girando a roleta…</div></div>`;
    lastNew = n - 1;
    animate(pick);
  } catch (e) {
    spinning = false; setMsg('Não foi possível registrar o sorteio. Confira a conexão e as regras do Firebase.'); syncBtn();
  } finally {
    if (got) fbdb.ref('lock').remove().catch(() => {});
  }
}

function animate(pick) {
  const list = wheelList(), idx = list.findIndex(o => o.i === pick), n = list.length;
  drawWheel();
  const cv = $('#wheel'), arc = 360 / n, center = (idx + .5) * arc, jit = (Math.random() - .5) * arc * .7;
  const want = ((360 - center + jit) % 360 + 360) % 360, cur = ((rot % 360) + 360) % 360;
  rot += 360 * 6 + (want - cur + 360) % 360;
  cv.style.transition = 'transform 5.2s cubic-bezier(.12,.6,.1,1)';
  void cv.offsetWidth;
  cv.style.transform = 'rotate(' + rot + 'deg)';
  beep(300, .08);
  setTimeout(finish, SPIN_MS + 100);
}

function finish() {
  spinning = false; rot = 0; draft[0] = draft[1] = '';
  $('#n0').value = ''; $('#n1').value = '';
  const cv = $('#wheel'); cv.style.transition = 'none'; cv.style.transform = 'none';
  refresh(); confetti(); fanfare();
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ---------- SOM E CONFETE ---------- */
let ac;
function beep(f, d, type = 'sine', when = 0) {
  if (!sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .25, 'triangle', i * .12));
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv = $('#cf'), c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const ps = Array.from({ length: 160 }, () => ({ x: innerWidth/2, y: innerHeight/2, vx: (Math.random()-.5)*18, vy: -Math.random()*16-4, s: 5+Math.random()*7, c: COLORS[rnd(12)], r: Math.random()*6, vr: (Math.random()-.5)*.4 }));
  let f = 0;
  (function tick() {
    c.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s/2, -p.s/3, p.s, p.s*.6); c.restore(); });
    if (++f < 180) requestAnimationFrame(tick); else c.clearRect(0, 0, cv.width, cv.height);
  })();
}

/* ---------- EVENTOS ---------- */
['n0', 'n1'].forEach((id, k) => $('#' + id).addEventListener('input', e => { draft[k] = e.target.value; dupOk = false; $('#dupbar').classList.add('hidden'); syncBtn(); }));
$('#spin').addEventListener('click', trySpin);
$('#dupok').addEventListener('click', () => { dupOk = true; trySpin(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'n0' || e.target.id === 'n1')) trySpin(); });
$('#snd').addEventListener('click', () => { sound = !sound; $('#snd').textContent = sound ? '🔊 Som ligado' : '🔇 Som desligado'; });
$('#snd').textContent = '🔊 Som ligado';
$('#print').addEventListener('click', () => window.print());

/* ---------- LISTA COMPARTILHADA (Firebase Realtime Database) ---------- */
(function init() {
  drawWheel(); renderLive();
  if (!window.firebase || !FIREBASE_CONFIG.databaseURL || FIREBASE_CONFIG.databaseURL.includes('COLE')) {
    note('Falta configurar o Firebase no começo do arquivo script.js (veja o README).'); return;
  }
  firebase.initializeApp(FIREBASE_CONFIG);
  fbdb = firebase.database(); picksRef = fbdb.ref('picks'); db = true;
  note('Conectando à lista compartilhada…', true);
  const slow = setTimeout(() => note('A lista compartilhada ainda não respondeu. Os dados podem estar desatualizados.'), 10000);
  picksRef.on('value', s => {
    clearTimeout(slow); loaded = true; note('');
    picks = Object.values(s.val() || {});
    refresh();
  }, () => { clearTimeout(slow); note('Erro ao ler a lista compartilhada. Confira as regras do Firebase.'); });
})();
