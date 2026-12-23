(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, body = document.body, gate = $('.gate'), song = $('#song'), musicBtn = $('.music'), stage = $('.stage');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);
root.classList.add('js');
history.scrollRestoration = 'manual'; scrollTo(0, 0);

/* ---------- curtain: two cloths whose tops lead; each gathers a little and slides off behind the stage lip ---------- */
const curtain = (() => {
  const cv = $('.curtain'), gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); let open = 0, wind = 0, ready = false, crop = 1;
  if (!gl) { cv.style.cssText = 'background:url(assets/curtain.jpg) 50%/cover;transition:transform 2.8s,opacity 2.8s'; return { set wind(v) {}, open() { cv.style.transform = 'translateY(-100%)'; } }; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
  in vec3 a; uniform float o,t,wd,crop; out vec2 uv; out float li; const float P=6.28318;
  void main(){ float u=a.x,v=a.y,s=a.z, lag=.17*v*v+.02*sin(v*3.+u*2.);
    float p=smoothstep(0.,1.,clamp(o*1.2-lag,0.,1.)); float w=mix(1.,.6,p);
    float x=s*(1.-(1.-u)*w+p*.565), e=4.*u*(1.-u);
    x+=s*sin(u*P*6.+v*1.2)*.012*p*e;
    x+=(1.-u)*(1.-p*.6)*(sin(v*3.4-t*1.3)*.006+sin(v*5.-t*6.)*.022*wd)*v;
    float y=1.-2.*v*(.94-.022*x*x); y+=wd*.012*sin(u*P*3.+t*5.)*v*v;
    gl_Position=vec4(x,y,0.,1.); uv=vec2(.5+s*u*.5*crop,v*.955);
    li=mix(1.,.86+.24*sin(u*P*6.+v*1.2),p)*(1.-.45*exp(-u*26.)*min(1.,o*8.))+wd*.12*sin(u*P*4.-t*5.+v*4.); }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
  precision mediump float; in vec2 uv; in float li; uniform sampler2D tx; out vec4 c; void main(){ c=vec4(texture(tx,uv).rgb*max(li,.12),1.); }`));
  gl.linkProgram(pr); gl.useProgram(pr);
  const NX = 72, NY = 26, vs = [], ix = [];
  for (const s of [-1, 1]) { const b = vs.length / 3; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) vs.push(i / NX, j / NY, s);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = b + j * (NX + 1) + i; ix.push(k, k + 1, k + NX + 1, k + 1, k + NX + 2, k + NX + 1); } }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vs), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 3, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uo = U('o'), ut = U('t'), uw = U('wd'), uc = U('crop');
  const img = new Image(); img.onload = () => { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); ready = true; size(); }; img.src = 'assets/curtain.jpg';
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * d; cv.height = h * d; gl.viewport(0, 0, cv.width, cv.height); if (img.width) crop = Math.min(1, (w / h) / (img.width / img.height)); };
  addEventListener('resize', size);
  let seen = true, t0 = 0; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(cv);
  const draw = n => { requestAnimationFrame(draw); if (!ready || !seen) return; if (t0) open = clamp((n - t0) / (calm ? 1 : 4200)) ** 1.5; wind *= .95;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(uo, open); gl.uniform1f(ut, n / 1000 % 600); gl.uniform1f(uw, calm ? 0 : wind); gl.uniform1f(uc, crop); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0); };
  requestAnimationFrame(draw);
  return { set wind(v) { wind = Math.max(wind, v); }, open() { t0 = performance.now(); } };
})();

/* ---------- glitter: a dense sheet that erodes into flying grains ---------- */
const sheet = $('.sheet'), dust = $('.dust'), sx = sheet.getContext('2d'), dx = dust.getContext('2d');
let W, H, D, cols, rows, cov, noise, twinkles, cleared = 0, breath = 0, front = 0, done = false, finishing = false;
const COL = ['#ff5b6b', '#d3162e', '#ffb38a', '#fff0d2', '#9c0c1f', '#ff8f9c'], MAX = innerWidth < 900 ? 3800 : 5200;
const px = new Float32Array(MAX), py = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX), life = new Float32Array(MAX), sz = new Float32Array(MAX), ph = new Float32Array(MAX); let head = 0;
const brushes = Array.from({ length: 5 }, () => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); for (let i = 0; i < 1500; i++) { const a = rnd(0, 6.283), r = 48 * Math.pow(Math.random(), .62), s = rnd(1, 3.4); g.globalAlpha = 1 - r / 60; g.fillRect(48 + r * Math.cos(a), 48 + r * Math.sin(a), s, s); } return c; });
const CELL = 20, soft = document.createElement('canvas'); soft.width = soft.height = 54;
{ const g = soft.getContext('2d'), q = g.createRadialGradient(27, 27, 14.5, 27, 27, 27); q.addColorStop(0, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, 54, 54); }
function layout() {
  D = Math.min(devicePixelRatio || 1, 2); W = gate.clientWidth; H = gate.clientHeight;
  for (const c of [sheet, dust]) { c.width = W * D; c.height = H * D; }
  const w = sheet.width, h = sheet.height, im = sx.createImageData(w, h), a = im.data, g2 = Math.max(1, Math.round(D * .8)), gw = Math.ceil(w / g2), row = new Float32Array(gw * 3);
  for (let y = 0, i = 0; y < h; y++) {
    if (y % g2 === 0) for (let x = 0; x < gw; x++) { const q = Math.random(), k = q * q * q, o = x * 3; row[o] = 66 + 189 * k; row[o + 1] = 4 + 34 * k * k; row[o + 2] = 14 + 44 * k * k; if (q > .982) { row[o] = 290; row[o + 1] = 120 + 130 * Math.random(); row[o + 2] = 110 + 100 * Math.random(); } }
    for (let x = 0; x < w; x++, i += 4) { const gx = x / w - .82, gy = y / h - .56, l = .3 + .74 * Math.exp(-(gx * gx * 2.6 + gy * gy * 4.4)), o = (x / g2 | 0) * 3; a[i] = row[o] * l; a[i + 1] = row[o + 1] * l; a[i + 2] = row[o + 2] * l; a[i + 3] = 255; } }
  sx.putImageData(im, 0, 0); sx.setTransform(D, 0, 0, D, 0, 0); dx.setTransform(D, 0, 0, D, 0, 0);
  for (let i = 0; i < W * H / 95; i++) { sx.globalAlpha = rnd(.35, 1); sx.fillStyle = Math.random() < .5 ? '#ffe2bd' : COL[Math.random() * 6 | 0]; const s = rnd(.9, 2.5); sx.fillRect(rnd(0, W), rnd(0, H), s, s); } sx.globalAlpha = 1;
  cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); cov = new Float32Array(cols * rows).fill(1); noise = cov.map(() => Math.random());
  twinkles = Array.from({ length: 150 }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(1, 2.6), p: rnd(0, 6.283), f: rnd(1.2, 3.6) }));
}
const grain = (x, y, ax, ay) => { const i = head = (head + 1) % MAX; px[i] = x; py[i] = y; vx[i] = ax; vy[i] = ay; life[i] = rnd(.9, 2.8); sz[i] = rnd(.7, 2.3); ph[i] = rnd(0, 6.283); };
const stamp = (x, y, r) => { sx.globalCompositeOperation = 'destination-out'; sx.save(); sx.translate(x, y); sx.rotate(rnd(0, 6.283)); sx.drawImage(brushes[Math.random() * 5 | 0], -r, -r, 2 * r, 2 * r); sx.restore(); };
function wear(c, r, amt, ax, ay) { const i = r * cols + c; if (cov[i] <= 0) return; const x = (c + Math.random()) * CELL, y = (r + Math.random()) * CELL; cov[i] -= amt;
  if (Math.random() < .55 || cov[i] <= 0) stamp(x, y, 26);
  if (cov[i] <= 0) { sx.globalCompositeOperation = 'destination-out'; sx.drawImage(soft, (c + .5) * CELL - 27, (r + .5) * CELL - 27, 54, 54); stamp(x, y, 34); }
  for (let k = 0; k < 2; k++) if (Math.random() < .8) grain(x, y, ax * rnd(.4, 1.3) + rnd(-90, 90), ay * rnd(.4, 1.3) + rnd(-90, 60)); }
function blow(s, dt) { front += dt * H * (.35 + .9 * s); const ox = W * .5, oy = H * 1.03;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c; if (cov[i] <= 0) continue; const ex = (c + .5) * CELL - ox, ey = (r + .5) * CELL - oy, d = Math.hypot(ex, ey) || 1;
    if (d < front * (.55 + .7 * noise[i])) { const v = (260 + 620 * noise[i]) * (.5 + s); wear(c, r, dt * s * (2.2 + 4 * noise[i]), ex / d * v, ey / d * v); } } }
function sweep(x, y, ax, ay) { const R = 46; for (let r = Math.max(0, (y - R) / CELL | 0); r <= Math.min(rows - 1, (y + R) / CELL | 0); r++) for (let c = Math.max(0, (x - R) / CELL | 0); c <= Math.min(cols - 1, (x + R) / CELL | 0); c++) if (Math.hypot((c + .5) * CELL - x, (r + .5) * CELL - y) < R) wear(c, r, .5, ax, ay); }

let last = 0, listenSince = 0, gone = false;
function frame(n) {
  if (gone) return; requestAnimationFrame(frame); const dt = Math.min(.04, (n - last) / 1000 || .016); last = n;
  const m = mic.level(); breath += ((finishing ? 1 : m) - breath) * (m > breath || finishing ? .3 : .08);
  if (breath > .12) { blow(breath, dt); curtain.wind = breath; }
  if (listenSince && !finishing && n - listenSince > 9000 && cleared < .04) { listenSince = 0; hint(gate.dataset.finger); }
  let sum = 0; for (let i = 0; i < cov.length; i++) sum += cov[i] > 0 ? cov[i] : 0; cleared = 1 - sum / cov.length;
  $('.bar i').style.transform = `scaleX(${clamp(cleared / .5)})`;
  if (cleared > .14) gate.classList.add('blown');
  if (cleared > .46 && !finishing) finish();
  dx.clearRect(0, 0, W, H); dx.globalCompositeOperation = 'lighter'; const t = n / 1000;
  for (const s of twinkles) { const i = Math.min(rows - 1, s.y / CELL | 0) * cols + Math.min(cols - 1, s.x / CELL | 0); if (cov[i] <= .2) continue; const a = Math.pow(Math.max(0, Math.sin(t * s.f + s.p)), 6); if (a < .05) continue; dx.globalAlpha = a; dx.fillStyle = '#fff0d8'; const r = s.s * (1 + a * 1.6); dx.fillRect(s.x - r, s.y - .5, 2 * r, 1); dx.fillRect(s.x - .5, s.y - r, 1, 2 * r); dx.fillRect(s.x - 1, s.y - 1, 2, 2); }
  const drag = Math.pow(.12, dt); let alive = 0;
  for (let q = 0; q < 6; q++) { dx.fillStyle = COL[q]; for (let i = q; i < MAX; i += 6) { if (life[i] <= 0) continue; alive++; life[i] -= dt; vx[i] = vx[i] * drag + Math.sin(py[i] * .013 + t * 2 + ph[i]) * 60 * dt; vy[i] = vy[i] * drag + 85 * dt; px[i] += vx[i] * dt; py[i] += vy[i] * dt;
    const g = .35 + .65 * Math.abs(Math.sin(t * 9 + ph[i])), s = sz[i] * (.6 + g * .7); dx.globalAlpha = clamp(life[i] * 1.6) * g; dx.fillRect(px[i], py[i], s, s); } }
  if (done && !alive && cleared > .999) { gone = true; gate.remove(); }
}
const hintEl = $('.hint'), hint = s => { hintEl.textContent = s; };

/* ---------- breath: loud, low and noisy, unlike a voice ---------- */
const mic = (() => { let ctx, an, stream, tb, fb, floor = .012, born = 0, even = 0, held = 0, then = 0;
  return {
    async start() {
      if (!navigator.mediaDevices?.getUserMedia) throw 0;
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (finishing) return this.stop(); await ctx.resume();
      an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .3; ctx.createMediaStreamSource(stream).connect(an); tb = new Float32Array(1024); fb = new Float32Array(512); born = performance.now(); },
    level() { if (!an) return 0; an.getFloatTimeDomainData(tb); let e = 0; for (const v of tb) e += v * v; e = Math.sqrt(e / 1024);
      if (performance.now() - born < 350) { floor = Math.min(.015, Math.max(floor, e)); return 0; }
      an.getFloatFrequencyData(fb); let lg = 0, ar = 0, k = 0; for (let i = 3; i < 90; i++) { const p = Math.pow(10, fb[i] / 10) + 1e-12; lg += Math.log(p); ar += p; k++; }
      // breath is spectrally even (measured .09-.38), speech and music are peaky (under .085); it must also last
      const now = performance.now(), dt = Math.min(.1, (now - then) / 1000), gateAt = Math.max(.028, floor * 2.4); then = now;
      even += (Math.exp(lg / k) / (ar / k) - even) * Math.min(1, dt * 11);
      const air = e > gateAt && (even > .115 || e > .5); held = air ? Math.min(.6, held + dt) : Math.max(0, held - dt * 1.5);
      if (held < .2) { if (!air) floor += (Math.min(e, .05) - floor) * .004; return 0; } return clamp(.35 + (e - gateAt) * 5); },
    stop() { an = null; stream?.getTracks().forEach(t => t.stop()); stream = null; if (ctx && ctx.state !== 'closed') ctx.close(); } };
})();

/* ---------- opening ---------- */
let begun = false;
function unlock() {
  stage.play().catch(() => {});
  song.muted = true; song.play().then(() => { if (!finishing) song.pause(); song.muted = false; }).catch(() => { song.muted = false; }); // unlock audio inside the tap
}
function begin() {
  if (begun) return; begun = true; unlock(); hint(gate.dataset.finger);
  mic.start().then(() => { if (finishing) return; hint(gate.dataset.ready); gate.classList.add('listening'); listenSince = performance.now(); }, () => {});
}
function finish() {
  if (finishing) return; finishing = true; mic.stop(); gate.classList.add('blown'); gate.style.pointerEvents = 'none';
  for (let i = 0; i < 320; i++) { grain(rnd(0, W), rnd(0, H), rnd(-14, 14), rnd(-40, 0)); life[head] = rnd(2.4, 6); } // sparkle left hanging over the curtain
  setTimeout(() => { done = true; curtain.open(); body.classList.add('open'); stage.play().catch(() => {}); play(true); }, calm ? 0 : 1100);
  setTimeout(() => { body.classList.remove('shut'); musicBtn.hidden = false; }, calm ? 0 : 3600);
  if (calm) { gone = true; gate.remove(); }
}
let lp = null;
gate.addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; lp = [e.clientX, e.clientY]; });
gate.addEventListener('pointermove', e => { if (!lp || finishing) return; const b = gate.getBoundingClientRect(), ax = e.clientX - lp[0], ay = e.clientY - lp[1], n = Math.max(1, Math.ceil(Math.hypot(ax, ay) / 24)); for (let i = 1; i <= n; i++) sweep(lp[0] + ax * i / n - b.left, lp[1] + ay * i / n - b.top, clamp(ax * 22, -700, 700), clamp(ay * 22, -700, 700)); curtain.wind = .35; lp = [e.clientX, e.clientY]; });
for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { lp = null; });
gate.addEventListener('click', e => { if (!e.target.closest('a,button')) begin(); });
$('.skip').addEventListener('click', () => { if (!begun) unlock(); finish(); });

const ramp = (to, ms) => { const a = song.volume, t = performance.now(), f = n => { song.volume = clamp(a + (to - a) * clamp((n - t) / ms)); if (n - t < ms && !song.paused) requestAnimationFrame(f); }; requestAnimationFrame(f); };
function play(on) { musicBtn.setAttribute('aria-pressed', on); musicBtn.setAttribute('aria-label', on ? musicBtn.dataset.on : musicBtn.dataset.off); if (on) { song.volume = 0; song.muted = false; song.play().then(() => ramp(.75, 2500)).catch(() => play(false)); } else song.pause(); }
musicBtn.addEventListener('click', () => play(song.paused));
let wasOn = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { wasOn = !song.paused; song.pause(); } else if (wasOn) song.play().catch(() => play(false)); });

$$('.names .r,.names .w').forEach((e, i) => e.style.setProperty('--d', [.2, .4, .5, 1, 1.7, 2.1, 3.2, 3.6, 3.9][i] + 's'));
layout(); requestAnimationFrame(frame);
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw && !finishing) { rw = innerWidth; layout(); front = 0; } });
document.fonts?.load('50px Allura');

/* ---------- the rest of the page ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -9% 0px' });
$$('.v').forEach(e => { const i = [...e.parentNode.children].indexOf(e); if (e.parentNode.matches('.fab,.two')) e.style.setProperty('--d', i * .1 + 's'); io.observe(e); });

// gold dust that keeps drifting round the couple while the stage is in view
if (!calm) { const cv = $('.sparks'), g = cv.getContext('2d'), P = Array.from({ length: 90 }, () => ({ x: .5 + rnd(-.46, .46), y: rnd(.34, .97), s: rnd(.6, 1.7), v: rnd(.004, .016), p: rnd(0, 6.283), f: rnd(.7, 2.4) })); let on = true;
  new IntersectionObserver(e => { on = e[0].isIntersecting; }).observe(cv);
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }; size(); addEventListener('resize', size);
  const go = n => { requestAnimationFrame(go); if (!on || !body.classList.contains('open')) return; const w = cv.clientWidth, h = cv.clientHeight, t = n / 1000; g.clearRect(0, 0, w, h); g.fillStyle = '#ffd9a0';
    for (const q of P) { const y = .34 + ((q.y - .34 - t * q.v) % .63 + .63) % .63; g.globalAlpha = (.15 + .85 * Math.pow(Math.abs(Math.sin(t * q.f + q.p)), 3)) * clamp((y - .34) * 8); g.beginPath(); g.arc((q.x + Math.sin(t * .35 + q.p) * .012) * w, y * h, q.s, 0, 6.283); g.fill(); } }; requestAnimationFrame(go); }

const env = $('.env'), letter = $('.letter'), pill = $('.pill'), hero = $('.hero'), rsvp = $('.rsvp');
function scrolled() { const vh = innerHeight, r = env.getBoundingClientRect();
  if (!calm) letter.style.setProperty('--p', clamp((vh * .45 - r.top) / (r.height - vh * .75)).toFixed(4));
  pill.classList.toggle('on', hero.getBoundingClientRect().bottom < vh * .2 && r.bottom < vh * .9 && rsvp.getBoundingClientRect().top > vh * .8); }
addEventListener('scroll', () => requestAnimationFrame(scrolled), { passive: true }); addEventListener('resize', scrolled); scrolled();

/* ---------- reply: the answers become a WhatsApp message ---------- */
const form = $('.reply'), more = $('.more'), who = form.elements.who, bad = (id, on) => { $('#' + id).hidden = !on; return on; };
form.addEventListener('change', () => { more.hidden = form.elements.come.value !== '0'; if (form.elements.come.value) bad('come-e', false); });
who.addEventListener('input', () => { if (who.value.trim()) { bad('who-e', false); who.removeAttribute('aria-invalid'); } });
form.addEventListener('submit', e => { e.preventDefault(); const f = form.elements, name = who.value.trim(), c = f.come.value, note = f.note.value.trim(), k = JSON.parse(form.dataset.keys);
  const noName = bad('who-e', !name), noAnswer = bad('come-e', !c); if (noName) who.setAttribute('aria-invalid', 'true');
  if (noName || noAnswer) { (noName ? who : f.come[0]).focus(); return; }
  const lines = [JSON.parse(form.dataset.msgs)[c], '', `${k[0]}: ${name}`]; if (c === '0') lines.push(`${k[1]}: ${Math.max(1, parseInt(f.n.value, 10) || 1)}`, `${k[2]}: ${f.on.value}`); if (note) lines.push(`${k[3]}: ${note}`);
  Object.assign(document.createElement('a'), { href: `https://wa.me/${form.dataset.to}?text=${encodeURIComponent(lines.join('\n'))}`, target: '_blank', rel: 'noopener' }).click(); });

const book = $('.book'), pages = [0, 1, 2].map(i => $(`.pg[data-i="${i}"]`)); let at = 0, timer;
const turn = () => { at = (at + 1) % 3; pages.forEach((p, i) => p.classList.toggle('up', i < at)); book.classList.toggle('marked', at === 2); };
book.addEventListener('click', () => { clearTimeout(timer); turn(); });
new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); const go = () => { if (at < 2) { turn(); timer = setTimeout(go, 1300); } }; timer = setTimeout(go, 1000); }, { threshold: .7 }).observe(book);
})();
