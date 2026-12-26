// A phone pauses a page in the background soon after its audio stops, and
// then nothing in it runs: no timers, no "online" event. So while a station
// is cut off by an outage, this plays a loop too quiet and too low to hear,
// which keeps the page (and its lock-screen controls) alive to reconnect.

const SAMPLE_RATE = 8_000;
// Browsers only keep the lock-screen controls for sounds over 5 seconds.
const SECONDS = 10;
// Below what phone speakers can play. Not pure silence, which browsers
// treat as no audio at all.
const HZ = 30;
const AMPLITUDE = 0.002;

let element: HTMLAudioElement | null = null;
let unlocked = false;
let wanted = false;

/** A mono 16-bit WAV file, made here so that it needs no internet. */
function makeLoop(): Blob {
  const samples = SAMPLE_RATE * SECONDS;
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i += 1) {
    const wave = Math.sin((2 * Math.PI * HZ * i) / SAMPLE_RATE);
    view.setInt16(44 + i * 2, Math.round(wave * AMPLITUDE * 32_767), true);
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

/**
 * Called when the listener starts a station: iPhones only let a sound start
 * by itself later if it was first played in a tap.
 */
export function unlockKeepAlive() {
  if (unlocked) return;
  if (!element) {
    element = new Audio(URL.createObjectURL(makeLoop()));
    element.loop = true;
  }
  const audio = element;
  audio
    .play()
    .then(() => {
      unlocked = true;
      if (!wanted) audio.pause();
    })
    .catch(() => {
      // Tried again on the next tap.
    });
}

export function startKeepAlive() {
  wanted = true;
  if (element?.paused) element.play().catch(() => {});
}

export function stopKeepAlive() {
  wanted = false;
  element?.pause();
}
