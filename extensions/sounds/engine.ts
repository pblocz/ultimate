/**
 * Everything audible, on Tone.js: the notification cues. Loaded on first use (`import('./engine.ts')`): Tone opens an
 * AudioContext when it loads, and a page plays only after a click.
 */
import * as Tone from 'tone'
import type { Sound } from './cues.ts'

/** A note as [start in seconds, frequency in Hz, length in seconds]. */
export type Note = readonly [number, number, number]

// One bus for everything: volume, a soft limiter so chords never clip, and a light shared reverb.
const master = new Tone.Volume(-6)
master.chain(new Tone.Limiter(-3), Tone.getDestination())
const reverb = new Tone.Reverb({ decay: 3.5, wet: 0.28 }).connect(master)

/** Sets the volume from 0 (silent) to 1. */
export function setVolume(volume: number) {
  master.mute = volume <= 0
  master.volume.rampTo(Tone.gainToDb(volume) - 6, 0.05)
}

// Soft bells for other extensions' notes: FM with a gentle bell ratio, through the reverb.
const bells = new Tone.PolySynth(Tone.FMSynth, {
  harmonicity: 3.01,
  modulationIndex: 1.6,
  oscillator: { type: 'sine' },
  envelope: { attack: 0.005, decay: 1.2, sustain: 0, release: 1.2 },
  modulation: { type: 'sine' },
  modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0, release: 0.4 },
}).connect(reverb)
bells.maxPolyphony = 24

const hz = (midi: number) => Tone.mtof(midi as Tone.Unit.MidiNote)

/** A tune as [start in seconds, MIDI notes struck together, velocity]. */
type Strike = readonly [number, readonly number[], number]

// The cues ring in a small room: a short tail, so nothing lingers past the sound itself.
const room = new Tone.Reverb({ decay: 0.7, wet: 0.14 }).connect(master)

// A kalimba: an FM tine, bright, woody and quick.
const kalimba = new Tone.PolySynth(Tone.FMSynth, {
  harmonicity: 7.02,
  modulationIndex: 2.2,
  oscillator: { type: 'sine' },
  envelope: { attack: 0.001, decay: 0.42, sustain: 0, release: 0.25 },
  modulation: { type: 'sine' },
  modulationEnvelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.05 },
}).connect(room)
kalimba.volume.value = -4

/**
 * One motif in G, varied per event: Needs input rises a fourth and stays open, Finished falls home from the fifth
 * (D–B–G), the landing is Finished with the octave under its last note and a faint sparkle above, and Failed falls a
 * major third to B♭, a gentle minor colour.
 */
const tunes: Record<Sound, Strike[]> = {
  input: [
    [0, [74], 0.6],
    [0.11, [79], 0.7],
  ],
  finished: [
    [0, [86], 0.55],
    [0.09, [83], 0.55],
    [0.18, [79], 0.7],
  ],
  landed: [
    [0, [86], 0.55],
    [0.09, [83], 0.55],
    [0.18, [79], 0.7],
    [0.18, [67], 0.5],
    [0.36, [91], 0.3],
  ],
  failed: [
    [0, [74], 0.5],
    [0.15, [70], 0.55],
  ],
}

/** Strikes `tune`, starting at `time` (seconds on Tone's clock). */
function strike(tune: Sound, time: number) {
  for (const [start, notes, velocity] of tunes[tune])
    kalimba.triggerAttackRelease(notes.map(hz), 0.12, time + start, velocity)
}

/** Plays notification sound `sound`. */
export async function play(sound: Sound) {
  await Tone.start()
  strike(sound, Tone.now() + 0.03)
}

/** Plays `notes` as bells at `volume` (the notification cues use 0.18). */
export async function playNotes(notes: readonly Note[], volume = 0.18) {
  await Tone.start()
  const now = Tone.now() + 0.03
  for (const [start, frequency, length] of notes)
    bells.triggerAttackRelease(frequency, length, now + start, Math.min(1, volume * 3))
}
