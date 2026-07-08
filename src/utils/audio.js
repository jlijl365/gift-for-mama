// 用 Web Audio API 合成生日歌旋律，不依赖任何外部音频文件/CDN
let ctx = null;
function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};

function playNote(freq, startTime, duration, volume = 0.18) {
  const audioCtx = getCtx();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

const S = 0.28; // short
const M = 0.42; // medium
const L = 0.85; // long

// 经典生日歌旋律
const MELODY = [
  ['G4', S], ['G4', S], ['A4', M], ['G4', M], ['C5', M], ['B4', L],
  ['G4', S], ['G4', S], ['A4', M], ['G4', M], ['D5', M], ['C5', L],
  ['G4', S], ['G4', S], ['G5', M], ['E5', M], ['C5', M], ['B4', M], ['A4', L],
  ['F5', S], ['F5', S], ['E5', M], ['C5', M], ['D5', M], ['C5', L],
];

let playing = false;
export function playHappyBirthday(onDone) {
  if (playing) return;
  playing = true;
  const audioCtx = getCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  let t = audioCtx.currentTime + 0.1;
  for (const [note, dur] of MELODY) {
    playNote(NOTE_FREQ[note], t, dur);
    t += dur;
  }
  setTimeout(() => {
    playing = false;
    if (onDone) onDone();
  }, (t - audioCtx.currentTime) * 1000);
}

// 轻柔的环境音铺垫（拆礼物场景用），几个稀疏的高音符
export function playAmbientChime() {
  const audioCtx = getCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const notes = ['C5', 'E5', 'G4', 'D5'];
  let t = audioCtx.currentTime + 0.1;
  notes.forEach((n) => {
    playNote(NOTE_FREQ[n], t, 1.2, 0.08);
    t += 0.9;
  });
}
