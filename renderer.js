// ============ Hanging scroll: physics + to-do list ============
const $ = (s) => document.querySelector(s);
const rig = $('#rig'), paper = $('#paper'), paperbg = $('#paperbg');
const topRoller = $('#top'), bottomRoller = $('#bottom'), seal = $('#seal');
const content = $('#content'), list = $('#list'), input = $('#newTask');

const PIN_X = 190, PIN_Y = 8;   // nail position (window coords)
const SW = 250;                 // paper width
const TOP_Y = 46, TOP_H = 26;   // top roller position / height
const PAPER_Y = TOP_Y + TOP_H / 2;

let Lmax = computeLmax();
function computeLmax() {
  return Math.max(240, Math.min(540, window.innerHeight - TOP_Y - TOP_H - 120));
}

// physics state: th = swing angle, L = unrolled length
const s = { th: 0, om: 0, L: 0, vL: 0, open: false };

// ---------- rope ----------
(function drawRope() {
  const svg = $('#rope');
  const lx = PIN_X - SW / 2 + 18, rx = PIN_X + SW / 2 - 18, y = TOP_Y + 8;
  svg.innerHTML =
    `<path d="M${PIN_X} ${PIN_Y} L${lx} ${y} M${PIN_X} ${PIN_Y} L${rx} ${y}"
       stroke="#5b3a1c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
     <path d="M${PIN_X} ${PIN_Y} L${lx} ${y} M${PIN_X} ${PIN_Y} L${rx} ${y}"
       stroke="#c9a46a" stroke-width="0.8" stroke-dasharray="2 3" fill="none"/>`;
})();
topRoller.style.top = TOP_Y + 'px';
paper.style.top = PAPER_Y + 'px';

// ---------- parchment drawing (ragged edges like the reference) ----------
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function jag(i, side) {
  let j = 1 + hash(i * 3.1 + side * 91) * 4;
  if (hash(i * 5.7 + side * 13) > 0.86) j += 4 + hash(i + side) * 5; // occasional tear
  return j;
}
function bandW(i, side) { return (side ? 1.5 : 3) + hash(i * 2.3 + side * 7) * (side ? 2.5 : 4.5); }

// static decorations
(function decorate() {
  let h = '';
  for (let x = 16; x < SW - 16; x += 6) {
    const y0 = 15 + hash(x) * 4, y1 = y0 + 7 + hash(x * 1.7) * 9;
    h += `<line x1="${x}" y1="${y0}" x2="${x + 2 + hash(x * 3) * 3}" y2="${y1}"/>`;
  }
  $('#hatchTop').innerHTML = h;
  let b = '';
  for (let x = 16; x < SW - 16; x += 6) {
    const y0 = -(10 + hash(x * 2.2) * 4), y1 = y0 - 7 - hash(x * 4.1) * 9;
    b += `<line x1="${x}" y1="${y0}" x2="${x + 2 + hash(x * 5) * 3}" y2="${y1}"/>`;
  }
  $('#hatchBot').innerHTML = b;
  let st = '';
  for (let k = 0; k < 7; k++) {
    st += `<ellipse cx="${30 + hash(k * 9) * 190}" cy="${60 + hash(k * 4.4) * 460}"
            rx="${18 + hash(k * 2) * 30}" ry="${12 + hash(k * 7) * 26}" fill="url(#stain)"/>`;
  }
  $('#stains').innerHTML = st;
})();

const pfill = $('#pfill'), bandL = $('#bandL'), bandR = $('#bandR'), hatchBot = $('#hatchBot');
let drawnH = -1;
function drawPaper(H) {
  if (Math.abs(H - drawnH) < 0.5) return;
  drawnH = H;
  paperbg.setAttribute('height', Math.max(1, H));
  const step = 12, n = Math.max(1, Math.ceil(H / step));
  const ys = [];
  for (let i = 0; i <= n; i++) ys.push(Math.min(H, i * step));
  const left = ys.map((y, i) => [jag(i, 0), y]);
  const right = ys.map((y, i) => [SW - jag(i, 1), y]);

  let d = `M${left[0][0]} 0`;
  for (const [x, y] of right) d += `L${x} ${y}`;
  for (let i = left.length - 1; i >= 0; i--) d += `L${left[i][0]} ${left[i][1]}`;
  pfill.setAttribute('d', d + 'Z');

  // dark ink edges
  let dl = `M${left[0][0]} 0`;
  for (const [x, y] of left) dl += `L${x} ${y}`;
  for (let i = left.length - 1; i >= 0; i--) dl += `L${left[i][0] + bandW(i, 0)} ${left[i][1]}`;
  bandL.setAttribute('d', dl + 'Z');
  let dr = `M${right[0][0]} 0`;
  for (const [x, y] of right) dr += `L${x} ${y}`;
  for (let i = right.length - 1; i >= 0; i--) dr += `L${right[i][0] - bandW(i, 1)} ${right[i][1]}`;
  bandR.setAttribute('d', dr + 'Z');

  hatchBot.setAttribute('transform', `translate(0 ${H})`);
  hatchBot.style.display = H > 60 ? '' : 'none';
}

function layoutContent() {
  content.style.height = (Lmax - 4) + 'px';
}
layoutContent();
window.addEventListener('resize', () => { Lmax = computeLmax(); layoutContent(); });

// ---------- render ----------
let last = { th: NaN, L: NaN };
function render() {
  if (Math.abs(s.th - last.th) < 0.0002 && Math.abs(s.L - last.L) < 0.05) return;
  last = { th: s.th, L: s.L };

  rig.style.transform = `rotate(${s.th}rad)`;
  const L = Math.max(0, s.L);
  const H = L + 14;                         // paper tucks under the bottom roller
  paper.style.height = H + 'px';
  drawPaper(H);

  const f = Math.min(1, L / Lmax);
  const d = 22 + 16 * (1 - f);              // bottom roll gets thinner as paper unrolls
  bottomRoller.style.height = d + 'px';
  bottomRoller.style.top = (TOP_Y + TOP_H - 3 + L) + 'px';
  seal.style.opacity = Math.max(0, 1 - L / 50);
  seal.style.transform = `scale(${1 - Math.min(1, L / 50) * 0.4})`;
}

// ---------- physics ----------
const drag = { down: false, active: false, x0: 0, th0: 0, target: 0, el: null };
let prev = performance.now();

function step(h) {
  // unrolling: a spring that overshoots a little, like a heavy roller dropping
  const target = s.open ? Lmax : 0;
  const K = s.open ? 48 : 90, C = s.open ? 8.5 : 17;
  s.vL += (K * (target - s.L) - C * s.vL) * h;
  s.L += s.vL * h;
  if (s.L < 0) {                            // rollers clack together
    if (s.vL < -60) s.om += (Math.random() - 0.5) * 0.25;
    s.L = 0;
    s.vL = -s.vL * 0.25;
  }

  // swinging: damped pendulum; longer scroll = heavier, slower swing
  const inertia = 1 + s.L / 200;
  let a = -(32 / inertia) * Math.sin(s.th) - 1.5 * s.om;
  if (drag.active) a += 280 * (drag.target - s.th) - 24 * s.om;
  // the falling roller tugs the scroll a little
  a += -s.vL * 0.0006 * Math.sign(s.th || 1e-9);
  s.om += a * h;
  s.th += s.om * h;
  const lim = 0.7 / Math.sqrt(inertia);
  if (s.th > lim) { s.th = lim; s.om *= -0.3; }
  if (s.th < -lim) { s.th = -lim; s.om *= -0.3; }
}

function frame(now) {
  const dt = Math.min(0.034, (now - prev) / 1000);
  prev = now;
  const n = 3;
  for (let i = 0; i < n; i++) step(dt / n);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function setOpen(v) {
  if (s.open === v) return;
  s.open = v;
  s.om += (Math.random() < 0.5 ? -1 : 1) * (v ? 0.3 : 0.45);
  if (v) setTimeout(() => s.open && input.focus(), 450);
  else input.blur();
}
window.hanger.onToggle(() => setOpen(!s.open));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

// ---------- mouse: click-through, nudging, dragging, clicking ----------
let ignoring = true;
function setIgnore(v) {
  if (v === ignoring) return;
  ignoring = v;
  window.hanger.setIgnoreMouse(v);
}

window.addEventListener('mousemove', (e) => {
  const overScroll = !!e.target.closest('.hit');
  setIgnore(!(overScroll || drag.down));
  // brushing past the rolled part makes it swing
  if (!drag.down && e.target.closest('.roller')) {
    const k = 0.0045 / (1 + s.L / 200);
    s.om -= Math.max(-25, Math.min(25, e.movementX)) * k;
  }
});
document.addEventListener('mouseleave', () => { if (!drag.down) setIgnore(true); });

for (const r of [topRoller, bottomRoller]) {
  r.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    r.setPointerCapture(e.pointerId);
    Object.assign(drag, { down: true, active: false, x0: e.clientX, th0: s.th, target: s.th, el: r });
  });
  r.addEventListener('pointermove', (e) => {
    if (!drag.down) return;
    const dx = e.clientX - drag.x0;
    if (!drag.active && Math.abs(dx) > 5) drag.active = true;
    // the scroll hangs below the nail, so moving the grabbed point right
    // means rotating counter-clockwise (negative angle)
    const r = Math.max(30, e.clientY - PIN_Y);
    if (drag.active) drag.target = drag.th0 - Math.atan2(dx, r);
  });
  r.addEventListener('pointerup', (e) => {
    if (!drag.down) return;
    const wasDrag = drag.active;
    drag.down = drag.active = false;
    if (!wasDrag) {
      // closed: any roller opens it. open: click the end (or the top) to roll up.
      setOpen(!s.open);
    }
    if (!e.target.closest('.hit')) setIgnore(true);
  });
}

// ---------- to-do list ----------
const KEY = 'scroll-todos';
let todos = [];
try { todos = JSON.parse(localStorage.getItem(KEY)) || []; } catch { todos = []; }
const save = () => localStorage.setItem(KEY, JSON.stringify(todos));

$('#date').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

function renderList() {
  list.innerHTML = '';
  for (const t of todos) {
    const li = document.createElement('li');
    if (t.done) li.className = 'done';

    const box = document.createElement('span');
    box.className = 'box';
    box.onclick = () => { t.done = !t.done; save(); renderList(); };

    const txt = document.createElement('span');
    txt.className = 'txt';
    const ink = document.createElement('span');
    ink.className = 'ink';
    ink.textContent = t.text;
    txt.appendChild(ink);
    txt.ondblclick = () => editItem(t, ink);

    const x = document.createElement('span');
    x.className = 'x';
    x.textContent = '×';
    x.title = 'Remove';
    x.onclick = () => { todos = todos.filter((o) => o !== t); save(); renderList(); };

    li.append(box, txt, x);
    list.appendChild(li);
  }
  const left = todos.filter((t) => !t.done).length;
  $('#count').textContent = todos.length ? `${todos.length - left} of ${todos.length} done` : 'nothing yet';
  seal.textContent = todos.length && left === 0 ? '✓' : String(left);
}

function editItem(t, ink) {
  ink.contentEditable = 'true';
  ink.focus();
  document.getSelection().selectAllChildren(ink);
  const finish = (keep) => {
    ink.contentEditable = 'false';
    const v = ink.textContent.trim();
    if (keep && v) t.text = v;
    save();
    renderList();
  };
  ink.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
  };
  ink.onblur = () => finish(true);
}

input.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const v = input.value.trim();
  if (!v) return;
  todos.push({ text: v, done: false, at: Date.now() });
  input.value = '';
  save();
  renderList();
  list.scrollTop = list.scrollHeight;
});

$('#clearDone').onclick = () => { todos = todos.filter((t) => !t.done); save(); renderList(); };

renderList();
