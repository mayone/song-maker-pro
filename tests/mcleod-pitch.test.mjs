import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  createMcLeodPitchDetector,
  keyMaximumLags,
  normalizedSquareDifference,
  parabolicPeak,
} from '../apps/songmaker/src/mic/McLeodPitch.js'

const WINDOW = 1024
const C4 = 261.626

function tone(sampleRate, partials, length = WINDOW) {
  return Float32Array.from({ length }, (_, i) =>
    partials.reduce((sum, [frequency, amplitude, phase = 0]) => sum + amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate + phase), 0),
  )
}

function whiteNoise(length = WINDOW) {
  let state = 1
  return Float32Array.from({ length }, () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 31 - 1
  })
}

function assertClose(actual, expected, tolerance, message) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message ?? 'value'}: ${actual} is not within ${tolerance} of ${expected}`)
}

test('the NSDF of a signal is 1 at lag 0 and stays between -1 and 1', () => {
  const nsdf = normalizedSquareDifference(tone(44100, [[C4, 0.8], [C4 * 2, 0.3, 1]]))
  assert.equal(nsdf.length, WINDOW)
  assertClose(nsdf[0], 1, 1e-12)
  for (const value of nsdf) {
    assert.ok(value >= -1 - 1e-12 && value <= 1 + 1e-12, `${value} is outside [-1, 1]`)
  }
})

test('the NSDF of a periodic signal peaks near 1 at its period and near -1 at half its period', () => {
  const nsdf = normalizedSquareDifference(tone(44100, [[441, 1]]))
  assertClose(nsdf[100], 1, 1e-3)
  assertClose(nsdf[50], -1, 1e-3)
})

test('the NSDF of silence is 0 at every lag', () => {
  assert.deepEqual([...normalizedSquareDifference(new Float32Array(8))], [0, 0, 0, 0, 0, 0, 0, 0])
})

test('key maxima: one lag for each positive lobe, the highest local maximum in it', () => {
  const nsdf = [1, 0.5, -0.2, 0.1, 0.6, 0.3, 0.8, 0.2, -0.1, -0.4, 0.3, 0.7, 0.4, -0.3, 0]
  assert.deepEqual(keyMaximumLags(nsdf), [6, 11])
})

test('key maxima: the lobe that starts at lag 0 has no key maximum', () => {
  const nsdf = [1, 0.4, 0.9, 0.2, -0.5, 0.2, 0.6, 0.1, -0.2, 0]
  assert.deepEqual(keyMaximumLags(nsdf), [6])
})

test('key maxima: a last lobe with no negative crossing counts when it has a local maximum', () => {
  assert.deepEqual(keyMaximumLags([1, -0.5, 0.2, 0.7, 0.5, 0.4]), [3])
})

test('key maxima: a last lobe that is still rising at the end has none', () => {
  assert.deepEqual(keyMaximumLags([1, -0.5, 0.2, 0.3, 0.5, 0.7]), [])
})

test('key maxima: none when the NSDF never goes from negative to positive', () => {
  assert.deepEqual(keyMaximumLags([1, 0.9, 0.8, 0.7, 0.6]), [])
  assert.deepEqual(keyMaximumLags([0, 0, 0, 0, 0]), [])
})

test('parabolic peak: finds the vertex of the parabola through 3 samples', () => {
  const parabola = (lag) => 0.9 - 0.02 * (lag - 10.3) ** 2
  const { lag, clarity } = parabolicPeak([9, 10, 11].reduce((nsdf, at) => Object.assign(nsdf, { [at]: parabola(at) }), []), 10)
  assertClose(lag, 10.3, 1e-12, 'lag')
  assertClose(clarity, 0.9, 1e-12, 'clarity')
})

test('parabolic peak: 3 equal samples give the middle sample', () => {
  assert.deepEqual(parabolicPeak([0.4, 0.4, 0.4], 1), { lag: 1, clarity: 0.4 })
})

for (const sampleRate of [44100, 48000]) {
  test(`a C4 sine at ${sampleRate} Hz: frequency within 0.1 Hz, probability above 0.99`, () => {
    const { freq, probability } = createMcLeodPitchDetector({ sampleRate })(tone(sampleRate, [[C4, 0.5, 0.7]]))
    assertClose(freq, C4, 0.1, 'freq')
    assert.ok(probability > 0.99, `probability ${probability}`)
  })
}

test('the sample rate defaults to 44100 Hz', () => {
  assertClose(createMcLeodPitchDetector()(tone(44100, [[440, 1]])).freq, 440, 0.1, 'freq')
})

test('a tone with a second harmonic stronger than its fundamental gives the fundamental', () => {
  const { freq } = createMcLeodPitchDetector({ sampleRate: 44100 })(tone(44100, [[220, 0.4], [440, 1, 1.1], [660, 0.5, 2.3]]))
  assertClose(freq, 220, 0.2, 'freq')
})

test('the first key maximum within 3% of the highest gives the pitch, and the highest gives the probability', () => {
  const samples = tone(44100, [[441, 1], [220.5, 0.1]])
  const nsdf = normalizedSquareDifference(samples)
  const atPeriod = parabolicPeak(nsdf, 100).clarity
  const atTwoPeriods = parabolicPeak(nsdf, 200).clarity
  assert.ok(atPeriod < atTwoPeriods && atPeriod > 0.97 * atTwoPeriods, `setup: ${atPeriod} and ${atTwoPeriods}`)

  const chosen = createMcLeodPitchDetector({ sampleRate: 44100 })(samples)
  assertClose(chosen.freq, 441, 1, 'freq')
  const highest = Math.max(...keyMaximumLags(nsdf).map((lag) => parabolicPeak(nsdf, lag).clarity))
  assert.ok(highest >= atTwoPeriods, `setup: ${highest}`)
  assert.equal(chosen.probability, highest)

  const strict = createMcLeodPitchDetector({ sampleRate: 44100, thresholdRatio: 1 })(samples)
  assert.ok(strict.freq < 300, `freq with ratio 1: ${strict.freq}`)
})

test('no pitch for silence, a constant signal and white noise', () => {
  const detect = createMcLeodPitchDetector({ sampleRate: 44100 })
  assert.equal(detect(new Float32Array(WINDOW)).freq, -1)
  assert.equal(detect(new Float32Array(WINDOW).fill(0.3)).freq, -1)
  assert.equal(detect(whiteNoise()).freq, -1)
})

test('no pitch below 80 Hz', () => {
  const detect = createMcLeodPitchDetector({ sampleRate: 44100 })
  assert.equal(detect(tone(44100, [[70, 1]])).freq, -1)
  assertClose(detect(tone(44100, [[90, 1]])).freq, 90, 0.1, 'freq')
})

test('no pitch when the highest key maximum is between 0.3 and 0.5', () => {
  const noise = whiteNoise()
  const samples = tone(44100, [[882, 0.4]]).map((value, i) => value + noise[i])
  const nsdf = normalizedSquareDifference(samples)
  const highest = Math.max(...keyMaximumLags(nsdf).map((lag) => nsdf[lag]))
  assert.ok(highest > 0.3 && highest < 0.5, `setup: highest key maximum ${highest}`)
  assert.equal(createMcLeodPitchDetector({ sampleRate: 44100, lowestFrequency: 1 })(samples).freq, -1)
  assert.ok(createMcLeodPitchDetector({ sampleRate: 44100, lowestFrequency: 1, minimumClarity: 0.3 })(samples).freq > 0, 'a pitch with a lower minimum')
})

test('gives the pitch and probability that patched pitchfinder 2.3.4 gave for 60 recorded tones', async () => {
  const cases = JSON.parse(await readFile(new URL('./fixtures/mcleod-pitch-pitchfinder-2.3.4.json', import.meta.url), 'utf8'))
  assert.equal(cases.length, 60)
  assert.ok(cases.filter(({ expected }) => expected.freq === -1).length >= 5)
  for (const [index, { sampleRate, partials, expected }] of cases.entries()) {
    const samples = tone(sampleRate, partials).map((value) => value * 0.25)
    const actual = createMcLeodPitchDetector({ sampleRate })(samples)
    if (expected.freq === -1) {
      assert.equal(actual.freq, -1, `case ${index}`)
      continue
    }
    assertClose(actual.freq, expected.freq, expected.freq * 1e-5, `case ${index} freq`)
    assertClose(actual.probability, expected.probability, 1e-3, `case ${index} probability`)
  }
})
