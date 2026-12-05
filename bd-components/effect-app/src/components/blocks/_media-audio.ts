// Private to media-player: short tracks made in the browser, with no network.
// Each track is a 32 second loop of soft chords and a slow plucked melody,
// built so the loop joins without a click (every sustained tone has a whole
// number of cycles in the loop), then tiled to the track's full length and
// wrapped in a WAV header. A real <audio> element plays the blob, so play,
// pause, seek and skip all work on real playback time.

const SAMPLE_RATE = 8000
const LOOP_SECONDS = 32
const CHORD_SECONDS = 8
const BLEND = 1.5

export interface Sound {
  /** Root note in hertz. */
  readonly root: number
  /** Four chords as semitones above the root. */
  readonly chords: ReadonlyArray<ReadonlyArray<number>>
  /** The plucked melody, as semitones above the root. */
  readonly melody: ReadonlyArray<number>
  /** Seconds between plucks. */
  readonly every: number
  /** Whole cycles of the slow swell in one loop. */
  readonly swell: number
  /** How much of the second harmonic the plucks carry, 0 to 1. */
  readonly bright: number
}

const hz = (root: number, semitones: number) => root * Math.pow(2, semitones / 12)

/** The nearest frequency with a whole number of cycles in the loop. */
const whole = (frequency: number) => Math.max(1, Math.round(frequency * LOOP_SECONDS)) / LOOP_SECONDS

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

const makeLoop = (sound: Sound): Int16Array => {
  const length = LOOP_SECONDS * SAMPLE_RATE
  const buffer = new Float32Array(length)
  const tau = Math.PI * 2

  // Sustained chords, blended into each other around the loop.
  sound.chords.forEach((chord, k) => {
    const start = k * CHORD_SECONDS
    const freqs = chord.map((s) => whole(hz(sound.root, s)))
    for (let i = 0; i < length; i++) {
      const t = i / SAMPLE_RATE
      // Signed distance from the chord's start, wrapped to half a loop each way.
      const u = ((t - start + LOOP_SECONDS / 2 + LOOP_SECONDS) % LOOP_SECONDS) - LOOP_SECONDS / 2
      const w = smooth((u + BLEND) / (2 * BLEND)) * (1 - smooth((u - CHORD_SECONDS + BLEND) / (2 * BLEND)))
      if (w <= 0) continue
      let sum = 0
      for (const f of freqs) sum += Math.sin(tau * f * t)
      buffer[i] += (w * sum) / freqs.length * 0.5
    }
  })

  // A slow swell over everything.
  const swellHz = sound.swell / LOOP_SECONDS
  for (let i = 0; i < length; i++) {
    buffer[i] *= 0.82 + 0.18 * Math.sin(tau * swellHz * (i / SAMPLE_RATE))
  }

  // Plucks: a sine with a touch of its second harmonic, decaying, written
  // around the loop's end so the tail of the last one meets the start.
  const plucks = Math.floor(LOOP_SECONDS / sound.every)
  for (let j = 0; j < plucks; j++) {
    const note = sound.melody[j % sound.melody.length]!
    const f = hz(sound.root, note)
    const at = Math.round(j * sound.every * SAMPLE_RATE)
    const span = Math.round(2.6 * SAMPLE_RATE)
    for (let n = 0; n < span; n++) {
      const t = n / SAMPLE_RATE
      const attack = Math.min(1, t / 0.008)
      const env = attack * Math.exp(-t * 2.4)
      const v = (Math.sin(tau * f * t) + sound.bright * 0.35 * Math.sin(tau * 2 * f * t)) * env * 0.2
      buffer[(at + n) % length] += v
    }
  }

  let peak = 0
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(buffer[i]!))
  const scale = peak > 0 ? 0.55 / peak : 1
  const out = new Int16Array(length)
  for (let i = 0; i < length; i++) out[i] = Math.round(buffer[i]! * scale * 32767)
  return out
}

const wav = (samples: Int16Array): ArrayBuffer => {
  const bytes = samples.length * 2
  const out = new ArrayBuffer(44 + bytes)
  const view = new DataView(out)
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i))
  }
  text(0, "RIFF")
  view.setUint32(4, 36 + bytes, true)
  text(8, "WAVE")
  text(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, bytes, true)
  new Int16Array(out, 44).set(samples)
  return out
}

const loops = new Map<string, Int16Array>()
const urls = new Map<string, string>()

/**
 * A blob URL for a track of `seconds` length, made on first use and kept.
 * `key` names the sound so two tracks never share a loop by accident.
 */
export const trackUrl = (key: string, sound: Sound, seconds: number): string => {
  const cacheKey = `${key}:${seconds}`
  const cached = urls.get(cacheKey)
  if (cached !== undefined) return cached
  let loop = loops.get(key)
  if (loop === undefined) {
    loop = makeLoop(sound)
    loops.set(key, loop)
  }
  const total = Math.round(seconds * SAMPLE_RATE)
  const samples = new Int16Array(total)
  for (let offset = 0; offset < total; offset += loop.length) {
    samples.set(offset + loop.length <= total ? loop : loop.subarray(0, total - offset), offset)
  }
  // Short fades so the track starts and ends without a click.
  const fadeIn = Math.min(total, Math.round(0.03 * SAMPLE_RATE))
  for (let i = 0; i < fadeIn; i++) samples[i] = Math.round(samples[i]! * (i / fadeIn))
  const fadeOut = Math.min(total, Math.round(0.25 * SAMPLE_RATE))
  for (let i = 0; i < fadeOut; i++) samples[total - 1 - i] = Math.round(samples[total - 1 - i]! * (i / fadeOut))
  const url = URL.createObjectURL(new Blob([wav(samples)], { type: "audio/wav" }))
  urls.set(cacheKey, url)
  return url
}
