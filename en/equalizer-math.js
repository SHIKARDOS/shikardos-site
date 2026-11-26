/**
 * SHIKARDOS PEq display mathematics. No audio processing or playback.
 * RBJ coefficient equations match the player's ParametricEqDesigner.
 * Reference: https://www.w3.org/TR/audio-eq-cookbook/
 * Source audit and exact profile provenance live outside the public site.
 */

export const LIMITS = Object.freeze({
  minFrequency: 20, maxFrequency: 20000,
  minGain: -12, maxGain: 12,
  minQ: 0.1, maxQ: 18,
  minSlope: 0.1, maxSlope: 1,
  minIntensity: 0, maxIntensity: 1,
  sampleRate: 48000,
});

export const DEFAULT_BANDS = Object.freeze([
  Object.freeze({ id: 'body', type: 'bell', frequency: 100, gain: 5, q: 1, slope: 1, enabled: true }),
  Object.freeze({ id: 'middle', type: 'bell', frequency: 1000, gain: -2, q: 1, slope: 1, enabled: true }),
  Object.freeze({ id: 'air', type: 'highShelf', frequency: 8000, gain: 3, q: 1, slope: 1, enabled: true }),
]);

const IDENTITY = Object.freeze({ b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 });
const COEFFICIENT_KEYS = Object.freeze(['b0', 'b1', 'b2', 'a1', 'a2']);

// These are the applied sections, not the profiles' approximate anchor tables.
const CRYSTAL_PROFILE = Object.freeze([
  Object.freeze({ type: 'bell', frequency: 223.17679850154968, gain: -1.2904439535900243, q: 0.707 }),
  Object.freeze({ type: 'bell', frequency: 3460.391477691789, gain: 0.5019552413252707, q: 1 }),
  Object.freeze({ type: 'highShelf', frequency: 6680.96996702649, gain: 5.429197150796521, slope: 1 }),
]);
const GRAVITY_PROFILE = Object.freeze([
  Object.freeze({ type: 'bell', frequency: 59.87154589440979, gain: 11.800663044410836, q: 0.5 }),
  Object.freeze({ type: 'bell', frequency: 92.83177667225557, gain: 1.1599764157906984, q: 2 }),
  Object.freeze({ type: 'bell', frequency: 277.8990988746275, gain: -1.9488155018648698, q: 1.4 }),
  Object.freeze({ type: 'bell', frequency: 598.7154589440978, gain: -0.32033350745004224, q: 1 }),
]);

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;

// Display-only input protection. Normal audio sample rates retain their value.
function safeSampleRate(value) {
  return Number.isFinite(value) && value >= 1000 && value <= 768000
    ? value : LIMITS.sampleRate;
}

function safeFrequency(value, sampleRate) {
  return clamp(finite(value, 1000), LIMITS.minFrequency,
    Math.min(LIMITS.maxFrequency, sampleRate * 0.49));
}

function normalizedBand(band, sampleRate) {
  const source = band ?? {};
  return {
    type: source.type === 'lowShelf' || source.type === 'highShelf' ? source.type : 'bell',
    frequency: safeFrequency(source.frequency, sampleRate),
    gain: clamp(finite(source.gain, 0), LIMITS.minGain, LIMITS.maxGain),
    q: clamp(finite(source.q, 1), LIMITS.minQ, LIMITS.maxQ),
    slope: clamp(finite(source.slope, 1), LIMITS.minSlope, LIMITS.maxSlope),
    enabled: source.enabled !== false,
  };
}

function normalizeCoefficients(b0, b1, b2, a0, a1, a2) {
  if (!Number.isFinite(a0) || Math.abs(a0) < 1e-12) return IDENTITY;
  const coefficients = { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
  return COEFFICIENT_KEYS.every(key => Number.isFinite(coefficients[key])) ? coefficients : IDENTITY;
}

/** Return normalized {b0,b1,b2,a1,a2}; a0 is one. Does not mutate band. */
export function designBand(band, sampleRate = LIMITS.sampleRate) {
  const rate = safeSampleRate(sampleRate);
  const b = normalizedBand(band, rate);
  if (!b.enabled || Math.abs(b.gain) < 1e-9) return IDENTITY;
  const amplitude = 10 ** (b.gain / 40);
  const omega = 2 * Math.PI * b.frequency / rate;
  const cosine = Math.cos(omega);
  const sine = Math.sin(omega);
  if (b.type === 'bell') {
    const alpha = sine / (2 * b.q);
    return normalizeCoefficients(
      1 + alpha * amplitude, -2 * cosine, 1 - alpha * amplitude,
      1 + alpha / amplitude, -2 * cosine, 1 - alpha / amplitude,
    );
  }
  const shape = clamp((amplitude + 1 / amplitude) * (1 / b.slope - 1) + 2, 0.001, 1000);
  const alpha = sine * 0.5 * Math.sqrt(shape);
  const twoSqrtAAlpha = 2 * Math.sqrt(amplitude) * alpha;
  if (b.type === 'lowShelf') {
    return normalizeCoefficients(
      amplitude * ((amplitude + 1) - (amplitude - 1) * cosine + twoSqrtAAlpha),
      2 * amplitude * ((amplitude - 1) - (amplitude + 1) * cosine),
      amplitude * ((amplitude + 1) - (amplitude - 1) * cosine - twoSqrtAAlpha),
      (amplitude + 1) + (amplitude - 1) * cosine + twoSqrtAAlpha,
      -2 * ((amplitude - 1) + (amplitude + 1) * cosine),
      (amplitude + 1) + (amplitude - 1) * cosine - twoSqrtAAlpha,
    );
  }
  return normalizeCoefficients(
    amplitude * ((amplitude + 1) + (amplitude - 1) * cosine + twoSqrtAAlpha),
    -2 * amplitude * ((amplitude - 1) + (amplitude + 1) * cosine),
    amplitude * ((amplitude + 1) + (amplitude - 1) * cosine - twoSqrtAAlpha),
    (amplitude + 1) - (amplitude - 1) * cosine + twoSqrtAAlpha,
    2 * ((amplitude - 1) - (amplitude + 1) * cosine),
    (amplitude + 1) - (amplitude - 1) * cosine - twoSqrtAAlpha,
  );
}

function magnitudeAt(coefficients, frequency, sampleRate) {
  const omega = 2 * Math.PI * frequency / sampleRate;
  const cos1 = Math.cos(omega), sin1 = Math.sin(omega);
  const cos2 = Math.cos(2 * omega), sin2 = Math.sin(2 * omega);
  const nr = coefficients.b0 + coefficients.b1 * cos1 + coefficients.b2 * cos2;
  const ni = -coefficients.b1 * sin1 - coefficients.b2 * sin2;
  const dr = 1 + coefficients.a1 * cos1 + coefficients.a2 * cos2;
  const di = -coefficients.a1 * sin1 - coefficients.a2 * sin2;
  const ratio = (nr * nr + ni * ni) / Math.max(dr * dr + di * di, 1e-24);
  const result = 10 * Math.log(Math.max(ratio, 1e-24)) / Math.LN10;
  return Number.isFinite(result) ? result : 0;
}

/** Response in dB; frequency is bounded to DC..Nyquist. Invalid coefficients give unity. */
export function magnitudeDb(coefficients, frequency, sampleRate = LIMITS.sampleRate) {
  const rate = safeSampleRate(sampleRate);
  if (!coefficients || !COEFFICIENT_KEYS.every(key => Number.isFinite(coefficients[key]))) return 0;
  return magnitudeAt(coefficients, clamp(finite(frequency, 20), 0, rate * 0.5), rate);
}

function profileCoefficients(profile, amount, sampleRate) {
  const intensity = clamp(finite(amount, 0), 0, 1);
  if (intensity <= 1e-9) return [];
  // Scale each section's gain, then redesign it, exactly as the player does.
  // Multiplying the final dB curve by intensity is not equivalent.
  return profile.map(band => designBand({ ...band, gain: band.gain * intensity }, sampleRate));
}

function compiledState(state) {
  const source = state ?? {};
  const sampleRate = safeSampleRate(source.sampleRate);
  return {
    sampleRate,
    bands: (Array.isArray(source.bands) ? source.bands : []).map(band => designBand(band, sampleRate)),
    gravity: profileCoefficients(GRAVITY_PROFILE, source.gravity, sampleRate),
    crystal: profileCoefficients(CRYSTAL_PROFILE, source.crystal, sampleRate),
    bypass: source.bypass === true,
  };
}

function cascadeAt(coefficients, frequency, sampleRate) {
  return coefficients.reduce((sum, coefficient) => sum + magnitudeAt(coefficient, frequency, sampleRate), 0);
}

/** The PEq curve only: this is the curve the player's editable nodes sit on. */
export function responseAt(state, frequency) {
  if (state?.bypass === true) return 0;
  const source = compiledState(state);
  return cascadeAt(source.bands, clamp(finite(frequency, 20), 0, source.sampleRate * 0.5), source.sampleRate);
}

/** PEq + GRAVITY + CRYSTAL, for explaining the combined spectral change. */
export function responseCombinedAt(state, frequency) {
  if (state?.bypass === true) return 0;
  const source = compiledState(state);
  const hz = clamp(finite(frequency, 20), 0, source.sampleRate * 0.5);
  return cascadeAt([...source.bands, ...source.gravity, ...source.crystal], hz, source.sampleRate);
}

/**
 * Equal-length plain arrays on a logarithmic axis. total is PEq; combined adds
 * the two effects. Bypass zeros both sums, retaining individual curves for ghosts.
 * Disabled user bands occupy their original slot and return zero throughout.
 */
export function sampleCurves(state, count = 256) {
  const source = compiledState(state);
  const size = clamp(Math.trunc(finite(count, 256)), 2, 4096);
  const maximum = Math.min(LIMITS.maxFrequency, source.sampleRate * 0.49);
  const logRange = Math.log(maximum / LIMITS.minFrequency);
  const frequencies = Array.from({ length: size }, (_, index) =>
    index === 0 ? LIMITS.minFrequency : index === size - 1 ? maximum
      : LIMITS.minFrequency * Math.exp(logRange * index / (size - 1)));
  const bands = source.bands.map(coefficients =>
    frequencies.map(hz => magnitudeAt(coefficients, hz, source.sampleRate)));
  const gravity = frequencies.map(hz => cascadeAt(source.gravity, hz, source.sampleRate));
  const crystal = frequencies.map(hz => cascadeAt(source.crystal, hz, source.sampleRate));
  const total = frequencies.map((_, index) => source.bypass ? 0
    : bands.reduce((sum, curve) => sum + curve[index], 0));
  const combined = total.map((value, index) => source.bypass ? 0 : value + gravity[index] + crystal[index]);
  return { frequencies, total, combined, bands, gravity, crystal };
}

/**
 * Return the selected band's new gain, without changing state or frequency.
 * Caller applies this gain AND safe frequency to the selected band. The target
 * is absolute PEq-curve height, independent of GRAVITY/CRYSTAL and bypass.
 * At its own frequency a bell contributes gain; a shelf contributes gain/2.
 */
export function dragBandToGain(state, index, frequency, targetTotalGain) {
  const bands = Array.isArray(state?.bands) ? state.bands : [];
  if (!Number.isInteger(index) || index < 0 || index >= bands.length) return 0;
  const sampleRate = safeSampleRate(state?.sampleRate);
  const selected = normalizedBand(bands[index], sampleRate);
  if (!selected.enabled || !Number.isFinite(targetTotalGain)) return selected.gain;
  const hz = safeFrequency(frequency, sampleRate);
  const otherResponse = bands.reduce((sum, band, bandIndex) => bandIndex === index ? sum
    : sum + magnitudeAt(designBand(band, sampleRate), hz, sampleRate), 0);
  const scale = selected.type === 'bell' ? 1 : 2;
  return clamp(scale * (targetTotalGain - otherResponse), LIMITS.minGain, LIMITS.maxGain);
}
