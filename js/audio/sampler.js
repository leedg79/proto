// 악기 샘플 재생 (기타·어쿠스틱·베이스·칙)
// 음원(v2.15.0): MusyngKite 사운드폰트(gleitz/midi-js-soundfonts 변환본, CC BY-SA 3.0)에서 3반음 간격으로 뽑은 mp3. 사이 음은 재생 속도로 맞춤
// 칙(뮤트) = MusyngKite electric_guitar_muted. 드럼은 drums.js(Pearl Master Studio, CC BY 3.0)
// 소리 다듬기(v2.15.0): 레가토(박 길이 뒤에도 자연스럽게 사라짐), 세기 표현(약할수록 고음을 깎음), 울림(인공 잔향, 설정 snd.reverb)
// 벤딩·릴리스·슬라이드·비브라토는 재생 속도(음높이) 자동 변화로 표현

import { getAudioContext, unlockAudio, withTimeout } from "./context.js";
import { getSetting } from "../core/storage.js";

const BASE = "./sounds/";
let index = null;
const buffers = {};   // inst → Map(midi → AudioBuffer)
const loading = {};
let master = null;

// 출력: master → 스피커(그대로) + 잔향 → 스피커. 클릭은 dryOut(잔향 없이)
let dry = null, conv = null, wet = null;
const REVERBS = { hall: [1.8, 2.6, 0.3], room: [0.6, 3.2, 0.22] };   // [길이초, 감쇠, 섞는 양]
export const REVERB_OPTS = [["hall", "넓은 방"], ["room", "작은 방"], ["off", "끔"]];
function impulse(ctx, sec, decay) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
export function setReverb(mode) {
  const ctx = getAudioContext(); if (!ctx || !wet || wet.context !== ctx) return;
  const r = REVERBS[mode];
  if (!r) { wet.gain.setTargetAtTime(0, ctx.currentTime, 0.05); return; }
  conv.buffer = impulse(ctx, r[0], r[1]);
  wet.gain.setTargetAtTime(r[2], ctx.currentTime, 0.05);
}
export function masterOut(ctx) {
  if (!master || master.context !== ctx) {
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    conv = ctx.createConvolver(); wet = ctx.createGain(); wet.gain.value = 0;
    master.connect(conv); conv.connect(wet); wet.connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 0.9; dry.connect(ctx.destination);
    const r = REVERBS[getSetting("snd.reverb", "hall")];
    if (r) { conv.buffer = impulse(ctx, r[0], r[1]); wet.gain.value = r[2]; }
  }
  return master;
}
export function dryOut(ctx) { masterOut(ctx); return dry; }

async function getIndex() {
  if (!index) index = await withTimeout(fetch(BASE + "index.json").then(r => r.json()), 15000, "음원 목록 불러오기");
  return index;
}

export async function loadInstrument(inst) {
  // 기타를 쓰면 칙(뮤트) 음원과 드럼도 미리 받아 둠(기다리지 않음)
  if (inst === "guitar" || inst === "acoustic") { if (!buffers.muted && !loading.muted) loadInstrument("muted").catch(() => {}); }
  import("./drums.js").then(d => d.loadDrums()).catch(() => {});
  if (buffers[inst]) return buffers[inst];
  if (loading[inst]) return loading[inst];
  // 실패하면(시간 초과 포함) 다음에 다시 시도할 수 있게 기억을 지움
  loading[inst] = withTimeout((async () => {
    const ctx = await unlockAudio();
    const idx = await getIndex();
    const map = new Map();
    await Promise.all(idx[inst].map(async m => {
      const ab = await (await fetch(`${BASE}${inst}/${m}.mp3`)).arrayBuffer();
      const buf = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej));
      map.set(m, buf);
    }));
    buffers[inst] = map;
    return map;
  })(), 25000, "음원 불러오기").catch(e => { delete loading[inst]; throw e; });
  return loading[inst];
}

export const isLoaded = inst => !!buffers[inst];

function nearest(map, midi) {
  let best = null;
  for (const m of map.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
  return best;
}

const rate = semis => Math.pow(2, semis / 12);

// opts: gain, bend(반음), release(반음: 벤딩된 음에서 시작해 내려옴), slideFrom(midi), vib(true), soft(해머·풀), pm(팜뮤트), out(연결 노드),
//       rel(손 뗀 뒤 사라지는 속도 초, 기본 0.12 ≈ 0.35초에 걸쳐 사라짐 · 칙·팜뮤트는 짧게)
export function playNote(inst, midi, when, dur, opts = {}) {
  const ctx = getAudioContext();
  const map = buffers[inst];
  if (!ctx || !map) return null;
  const s = nearest(map, midi);
  const src = ctx.createBufferSource();
  src.buffer = map.get(s);
  const base = rate(midi - s);
  const p = src.playbackRate;
  const g = ctx.createGain();
  const vol = (opts.gain ?? 0.8) * (opts.soft ? 0.55 : 1);
  let pitch = base;
  if (opts.release) { pitch = base * rate(opts.release); p.setValueAtTime(pitch, when); p.linearRampToValueAtTime(base, when + Math.min(0.18, dur * 0.6)); pitch = base; }
  else if (opts.slideFrom != null) { p.setValueAtTime(rate(opts.slideFrom - s), when); p.linearRampToValueAtTime(base, when + (opts.slideTime ?? Math.min(0.09, dur * 0.5))); }
  else p.setValueAtTime(base, when);
  let vibStart = when + Math.min(0.2, dur * 0.35);
  if (opts.bend) {
    const t0 = when + Math.min(0.05, dur * 0.15), t1 = t0 + Math.min(0.16, dur * 0.45);
    p.setValueAtTime(base, t0);
    p.linearRampToValueAtTime(base * rate(opts.bend), t1);
    pitch = base * rate(opts.bend);
    vibStart = Math.max(vibStart, t1 + 0.02);
  }
  const vibDur = when + dur - vibStart;
  if (opts.vib && vibDur > 0.12) {
    const n = 64, curve = new Float32Array(n), cycles = Math.max(1, Math.round(vibDur * 5.5));
    for (let i = 0; i < n; i++) curve[i] = pitch * rate(0.35 * Math.sin((i / (n - 1)) * cycles * 2 * Math.PI));
    try { p.setValueCurveAtTime(curve, vibStart, vibDur); } catch (_) {}
  }
  // 레가토: 박 길이까지 그대로 울리고 손을 떼듯 천천히 사라짐(칙·팜뮤트는 짧게)
  const rel = opts.rel ?? (opts.pm ? 0.03 : 0.12);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.005);
  g.gain.setValueAtTime(vol, when + dur);
  g.gain.setTargetAtTime(0.0001, when + dur, rel);
  if (opts.pm) {
    // 팜뮤트: 높은 배음을 깎고 짧게
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 700; f.Q.value = 0.8;
    src.connect(f); f.connect(g);
  } else if (getSetting("snd.vel", true)) {
    // 세기 표현: 약하게 친 음일수록 고음이 줄어 어두운 소리
    const v = Math.max(0.05, Math.min(1, vol / 0.85));
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 0.5; f.frequency.value = 1800 + 10000 * v * v;
    src.connect(f); f.connect(g);
  } else src.connect(g);
  g.connect(opts.out || masterOut(ctx));
  src.start(when);
  src.stop(when + dur + rel * 6 + 0.05);
  return src;
}

// 코드 스트럼: 낮은 음부터 조금씩 늦게
export function strum(inst, midis, when, dur, { gain = 0.5, spread = 0.014, up = false, out, pm = false, rel } = {}) {
  const list = up ? [...midis].reverse() : midis;
  list.forEach((m, i) => playNote(inst, m, when + i * spread, dur, { gain, out, pm, rel }));
}
