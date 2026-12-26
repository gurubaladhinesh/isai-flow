// Loudest point of the tone at full volume: soft next to a station.
const PEAK_GAIN = 0.25;
const MAX_WAIT_MS = 700;
/** Three soft falling notes, each quieter, about 0.8 seconds in all. */
const NOTES = [
  { hz: 523, at: 0, seconds: 0.3, level: 0.9 },
  { hz: 440, at: 0.17, seconds: 0.36, level: 0.75 },
  { hz: 349, at: 0.34, seconds: 0.42, level: 0.6 },
];

let context: AudioContext | null = null;
let unlocked = false;
let playing: GainNode | null = null;

/**
 * Browsers only allow sound that begins with a tap, so this is called when
 * the listener starts a station; the tone can then play later on its own.
 */
export function unlockCues() {
  if (unlocked || typeof AudioContext === "undefined") return;
  try {
    const audio = (context ??= new AudioContext());
    // Suspended until a tone is needed, so it uses no battery.
    void audio
      .resume()
      .then(() => {
        unlocked = true;
        return playing ? undefined : audio.suspend();
      })
      .catch(() => {});
  } catch {
    // No tone on this browser.
  }
}

/** Stops the tone if it is playing, e.g. because the listener paused. */
export function stopCue() {
  playing?.disconnect();
  playing = null;
}

/**
 * Tells the listener that the internet dropped. The tone is made on the
 * device, so it needs no internet itself.
 */
export async function playOutageCue(volume: number) {
  const audio = context;
  if (!audio || volume <= 0) return;
  stopCue();
  try {
    const output = audio.createGain();
    playing = output;
    output.gain.value = PEAK_GAIN * Math.min(1, volume);
    output.connect(audio.destination);

    const askedAt = Date.now();
    await audio.resume();
    // Stopped while the sound system was waking up, or it took so long (a
    // locked phone can refuse until the next tap) that the moment is gone.
    if (playing !== output) return;
    if (Date.now() - askedAt > MAX_WAIT_MS) {
      stopCue();
      void audio.suspend().catch(() => {});
      return;
    }

    let last: OscillatorNode | null = null;
    for (const note of NOTES) {
      const start = audio.currentTime + note.at;
      const end = start + note.seconds;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = "sine";
      tone.frequency.value = note.hz;
      // Short ramps at both ends, so the notes never click.
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(note.level, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, end);
      tone.connect(gain).connect(output);
      tone.start(start);
      tone.stop(end);
      last = tone;
    }
    if (!last) return;
    last.onended = () => {
      // Another tone, or none, may be playing by now.
      if (playing !== null && playing !== output) return;
      stopCue();
      void audio.suspend().catch(() => {});
    };
  } catch {
    stopCue();
  }
}
