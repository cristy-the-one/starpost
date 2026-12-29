const $ = (id) => document.getElementById(id);
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const mix = (x, y, t) => x + (y - x) * t;
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const tau = Math.PI * 2;
const canvas = $('sky'),
  // Use the same software-backed surfaces for the flight and its textures.
  // Some browser drivers drop the entire scene during long, additive trails.
  c = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
// Keep reusable maps, textures and postage off the GPU's render surface.
// A lost display context can then repaint the scene from the original art.
const artContext = (surface) => surface.getContext('2d', { willReadFrequently: true });
const art = {},
  frames = [],
  keys = new Set();
const scenes = ['Sapphire Rings', 'Ember Drift', 'Moonrise'];
let W,
  H,
  U,
  portrait,
  D,
  clock = 0,
  scene = 'title',
  dialog = '',
  drag = null,
  queued = false,
  ending = 0,
  offset = 0;
let engine,
  pilot,
  depthData,
  heightData,
  launcher,
  puffData,
  puffEvents,
  chart,
  trackLength,
  pf,
  pi,
  field,
  kind,
  journey,
  jf,
  ji,
  gravity,
  laps,
  study,
  signals,
  stations,
  orbitView,
  jobData,
  jobClock,
  bookData,
  mailbox,
  postData,
  postMarker,
  postWait,
  marks,
  forecast,
  predicted;
// High belts begin here in engine/depth.blood. Classic uses the entire chart.
const chaseStart = 448;
let free = true;
const trip = {};
const job = {};
const story = {};
const ship = {};
const postal = { focus: -1 };
function storage(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('starpost.' + key);
    localStorage.setItem('starpost.' + key, value);
  } catch {}
}
const digits = (n) => String(n).padStart(6, '0');
const recordKey = () => (free ? 'galaxy-best' : 'best');
let best = Number(storage(recordKey())) || 0;
$('best').textContent = digits(best);
function initEngine() {
  const wasm = Uint8Array.from(atob(bundle.engine), (x) => x.charCodeAt(0));
  engine = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
  engine.__wasm_call_ctors?.();
  trackLength = engine.post_length();
  pilot = engine.blood_alloc(engine.post_pilot_bytes(), 16);
  chart = engine.blood_alloc(engine.post_chart_bytes(), 16);
  journey = engine.blood_alloc(engine.post_journey_bytes(), 16);
  forecast = engine.blood_alloc(16 * 8, 16);
  launcher = engine.blood_alloc(engine.post_puffs_bytes(), 16);
  const buffer = engine.memory.buffer;
  depthData = new Float32Array(buffer, pilot + 88, 3);
  heightData = new Float32Array(buffer, pilot + 104, 4);
  puffData = new Float32Array(buffer, launcher, engine.post_puffs_bytes() / 4);
  puffEvents = new Int32Array(buffer, launcher + 16, 4);
  predicted = new Float32Array(buffer, forecast, 32);
  orbitView = new Int32Array(buffer, journey + 172, 4);
  jobData = new Int32Array(buffer, journey + 188, 8);
  jobClock = new Float32Array(buffer, journey + 220, 4);
  marks = new Float32Array(buffer, journey + 236, 10);
  bookData = new Int32Array(buffer, journey + 276, 2);
  mailbox = new Float32Array(buffer, journey + 284, 2);
  postData = new Int32Array(buffer, journey + 292, 8);
  postMarker = new Float32Array(buffer, journey + 324, 4);
  postWait = new Float32Array(buffer, journey + 340, 6);
  jf = new Float32Array(buffer, journey, 6);
  ji = new Int32Array(buffer, journey + 24, 6);
  gravity = new Float32Array(buffer, journey + 48, 5);
  laps = new Int32Array(buffer, journey + 68, 16);
  study = new Float32Array(buffer, journey + 132, 1);
  signals = new Float32Array(buffer, journey + 136, 6);
  stations = new Int32Array(buffer, journey + 160, 3);
  pf = new Float32Array(buffer, pilot, 10);
  pi = new Int32Array(buffer, pilot + 40, 12);
  field = new Float32Array(buffer, chart, engine.post_chart_bytes() / 4);
  kind = new Int32Array(buffer, chart, field.length);
  engine.post_reset(pilot, chart);
  sync();
}
// The views alias Blood's @repr(C) types. Only the simulation writes them.
function sync() {
  if (free) {
    [trip.dx, trip.dy, trip.song, trip.aurora, trip.warp, trip.buffer] = jf;
    [trip.rings, trip.cores, trip.seals, trip.count, trip.portals, trip.seed] = ji;
    [trip.arc, trip.pull, trip.trim, trip.sling, trip.peak] = gravity;
    [
      trip.well,
      trip.lap,
      trip.loops,
      trip.blueBest,
      trip.redBest,
      trip.launches,
      trip.bonus,
      trip.once,
      trip.twice,
      trip.thrice,
      trip.crystals,
      trip.tunnels,
      trip.visits,
      trip.system,
      trip.seen,
      trip.finds,
    ] = laps;
    trip.progress = study[0];
    [trip.localTime, trip.rate, trip.strength, trip.ratio, trip.closing, trip.echo] = signals;
    [trip.radio, trip.tuned, trip.passes] = stations;
    [trip.ride, trip.release, trip.rider, trip.delivered] = orbitView;
    [job.type, job.system, job.world, job.stage, job.pieces, job.target, job.pay, job.variant] = jobData;
    [job.timer, job.angle, job.radius, job.size] = jobClock;
    [story.step, story.letters] = bookData;
    [story.x, story.y] = mailbox;
    [
      postal.focus,
      postal.system,
      postal.world,
      postal.located,
      postal.delivered,
      postal.answered,
      postal.replies,
      postal.choices,
    ] = postData;
    [postal.x, postal.y, postal.progress, postal.size] = postMarker;
  }
  [
    ship.x,
    ship.y,
    ship.vx,
    ship.vy,
    ship.scroll,
    ship.speed,
    ship.time,
    ship.dash,
    ship.charge,
    ship.shield,
  ] = pf;
  [
    ship.score,
    ship.hearts,
    ship.stamps,
    ship.stars,
    ship.chain,
    ship.combo,
    ship.award,
    ship.sector,
    ship.state,
    ship.event,
    ship.source,
    ship.smashed,
  ] = pi;
  [ship.z, ship.lift, ship.reload] = depthData;
  [ship.altitude, ship.climb, ship.spread] = heightData;
}

const music = $('song');
music.volume = 0.45;
let audioContext,
  noise,
  mute = storage('mute') === 'yes';
const effectGain = 0.3;
function unlock() {
  if (!audioContext && window.AudioContext) {
    audioContext = new AudioContext();
    noise = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
    const s = noise.getChannelData(0);
    for (let i = 0; i < s.length; i++) s[i] = Math.random() * 2 - 1;
  }
  if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
}
function audioState() {
  updateBeacon();
  const on = !mute && (scene === 'play' || scene === 'arrival') && !dialog && !document.hidden;
  if (on) music.play().catch(() => {});
  else music.pause();
  $('sound')
    .querySelector('use')
    .setAttribute('href', mute ? '#silent' : '#volume');
  $('sound').setAttribute('aria-label', mute ? 'Unmute' : 'Mute');
}
function fx(from, to, duration, amp = 0.32, type = 'sine', delay = 0) {
  if (!audioContext || mute) return;
  const a = audioContext,
    g = a.createGain(),
    now = a.currentTime + delay;
  let source, freq;
  if (type === 'noise') {
    source = a.createBufferSource();
    source.buffer = noise;
    const filter = a.createBiquadFilter();
    filter.type = 'lowpass';
    freq = filter.frequency;
    source.connect(filter);
    filter.connect(g);
  } else {
    source = a.createOscillator();
    source.type = type;
    freq = source.frequency;
    source.connect(g);
  }
  freq.setValueAtTime(from, now);
  freq.exponentialRampToValueAtTime(to, now + duration);
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(amp * effectGain, now + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  g.connect(a.destination);
  source.start(now);
  source.stop(now + duration + 0.01);
}
function chime() {
  fx(610, 1300, 0.16, 0.27);
  fx(1660, 1680, 0.32, 0.13, 'sine', 0.055);
}
function whoosh() {
  fx(240, 4800, 0.8, 1, 'noise');
  fx(85, 410, 0.48, 0.36, 'triangle');
}
function toggleAudio() {
  unlock();
  mute = !mute;
  storage('mute', mute ? 'yes' : 'no');
  audioState();
  chime();
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  // Limit raster work on high-density displays while retaining a sharp HUD.
  D = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2304000 / (W * H)));
  portrait = W / H <= 1.1;
  U = portrait ? Math.min(W / 432, H / 685) : Math.min(W / 1280, H / 720);
  canvas.width = Math.round(W * D);
  canvas.height = Math.round(H * D);
  document.body.style.setProperty('--u', U + 'px');
  document.body.style.setProperty('--cx', Math.max(W * 0.27, W * 0.5 - 282 * U) + 'px');
  c.imageSmoothingQuality = 'medium';
  repaint = true;
}
const scaleFlight = () => Math.min(H / 720, W / (portrait ? 790 : 880));
const viewWidth = () => W / scaleFlight();
const viewX = () => clamp(ship.x - (portrait ? 173 : 240), 0, Math.max(0, 1220 - viewWidth()));
function decode(url) {
  return new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => fail(Error('Unable to decode artwork'));
    im.src = url;
  });
}
