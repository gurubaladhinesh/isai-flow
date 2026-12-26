/** Length of the tones, and of the station's own fade-in after an outage. */
export const CUE_MS = 1_000;

// Loudest point of a tone at full volume: soft next to a station.
const PEAK_GAIN = 0.2;
const MAX_WAIT_MS = 700;
const LOW_HZ = 330;
const HIGH_HZ = 660;

let context: AudioContext | null = null;
let unlocked = false;
let playing: OscillatorNode | null = null;

/**
 * Browsers only allow sound that begins with a tap, so this is called when
 * the listener starts a station; the tones can then play later on their own.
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
    // No tones on this browser.
  }
}

/** Stops a tone that is playing, e.g. because the listener paused. */
export function stopCue() {
  const tone = playing;
  playing = null;
  try {
    tone?.stop();
  } catch {
    // Already stopped.
  }
}

/**
 * Plays a one-second tone made on the device, so it needs no internet:
 * "out" falls and fades away, "in" rises and swells.
 */
export async function playCue(kind: "out" | "in", volume: number) {
  const audio = context;
  if (!audio || volume <= 0) return;
  stopCue();
  try {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    playing = tone;
    tone.connect(gain).connect(audio.destination);
    tone.onended = () => {
      gain.disconnect();
      if (playing !== null && playing !== tone) return;
      playing = null;
      void audio.suspend().catch(() => {});
    };
    const askedAt = Date.now();
    await audio.resume();
    // Stopped while the sound system was waking up, or it took so long (a
    // locked phone can refuse until the next tap) that the moment is gone.
    if (playing !== tone) return;
    if (Date.now() - askedAt > MAX_WAIT_MS) {
      playing = null;
      void audio.suspend().catch(() => {});
      return;
    }

    const start = audio.currentTime;
    const end = start + CUE_MS / 1_000;
    const peak = PEAK_GAIN * Math.min(1, volume);
    const falling = kind === "out";
    tone.type = "sine";
    tone.frequency.setValueAtTime(falling ? HIGH_HZ : LOW_HZ, start);
    tone.frequency.exponentialRampToValueAtTime(
      falling ? LOW_HZ : HIGH_HZ,
      end,
    );
    // Short ramps at both ends, so the tone never clicks.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, falling ? start + 0.05 : end - 0.25);
    gain.gain.linearRampToValueAtTime(0, end);
    tone.start(start);
    tone.stop(end);
  } catch {
    playing = null;
  }
}
