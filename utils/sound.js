// Звуковой сигнал через Web Audio API — без внешних файлов, работает офлайн.
let ctx = null;

// Вызывать из обработчика клика (браузеры разрешают звук только после действия пользователя).
export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    /* звук недоступен — не критично */
  }
}

export function playBeep() {
  if (!ctx) return;
  try {
    const start = ctx.currentTime + 0.02;
    [0, 0.28, 0.56].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 1175 : 880;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, start + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start + offset);
      osc.stop(start + offset + 0.25);
    });
  } catch {
    /* ignore */
  }
}
