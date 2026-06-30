let audioCache = null;

function criarAudio() {
  const noDom = document.querySelector('audio[src*="lembrete"]');
  if (noDom) return noDom;
  if (!audioCache) {
    audioCache = new Audio('sounds/lembrete.wav');
    audioCache.preload = 'auto';
    audioCache.volume = 1;
  }
  return audioCache;
}

async function tocarSomWebAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') await ctx.resume();

  const notas = [880, 1108.73, 1318.51];
  const inicio = ctx.currentTime;

  notas.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(ctx.destination);

    const t0 = inicio + i * 0.12;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

    osc.start(t0);
    osc.stop(t0 + 0.3);
  });

  setTimeout(() => ctx.close().catch(() => {}), 1200);
}

/** Toca o som de lembrete (arquivo WAV + fallback Web Audio). */
export async function tocarSomLembrete() {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    const audio = criarAudio();
    audio.currentTime = 0;
    await audio.play();
  } catch {
    await tocarSomWebAudio();
  }
}
