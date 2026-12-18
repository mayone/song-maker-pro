const NO_PITCH = -1
const DEFAULT_OPTIONS = {
    sampleRate: 44100,
    thresholdRatio: 0.97,
    minimumClarity: 0.5,
    lowestFrequency: 80,
}

export function normalizedSquareDifference(samples) {
    const size = samples.length
    const nsdf = new Float64Array(size)
    for (let lag = 0; lag < size; lag++) {
        let correlation = 0
        let energy = 0
        for (let i = 0; i + lag < size; i++) {
            const early = samples[i]
            const late = samples[i + lag]
            correlation += early * late
            energy += early * early + late * late
        }
        nsdf[lag] = energy > 0 ? (2 * correlation) / energy : 0
    }
    return nsdf
}

export function keyMaximumLags(nsdf) {
    const lags = []
    let lag = 1
    while (lag < nsdf.length && nsdf[lag] > 0) {
        lag++
    }
    let highest = -1
    for (; lag < nsdf.length - 1; lag++) {
        if (nsdf[lag] <= 0) {
            if (highest !== -1) {
                lags.push(highest)
                highest = -1
            }
            continue
        }
        const isLocalMaximum = nsdf[lag] > nsdf[lag - 1] && nsdf[lag] >= nsdf[lag + 1]
        if (isLocalMaximum && (highest === -1 || nsdf[lag] > nsdf[highest])) {
            highest = lag
        }
    }
    if (highest !== -1) {
        lags.push(highest)
    }
    return lags
}

export function parabolicPeak(nsdf, lag) {
    const before = nsdf[lag - 1]
    const at = nsdf[lag]
    const after = nsdf[lag + 1]
    const curvature = before - 2 * at + after
    if (curvature === 0) {
        return { lag, clarity: at }
    }
    const offset = (before - after) / (2 * curvature)
    return { lag: lag + offset, clarity: at - ((before - after) * offset) / 4 }
}

export function createMcLeodPitchDetector(options = {}) {
    const { sampleRate, thresholdRatio, minimumClarity, lowestFrequency } = { ...DEFAULT_OPTIONS, ...options }

    return function detectPitch(samples) {
        const nsdf = normalizedSquareDifference(samples)
        const peaks = keyMaximumLags(nsdf)
            .filter((lag) => nsdf[lag] >= minimumClarity)
            .map((lag) => parabolicPeak(nsdf, lag))
        if (peaks.length === 0) {
            return { freq: NO_PITCH, probability: 0 }
        }
        const highestClarity = Math.max(...peaks.map((peak) => peak.clarity))
        const chosen = peaks.find((peak) => peak.clarity >= thresholdRatio * highestClarity)
        const freq = sampleRate / chosen.lag
        if (freq < lowestFrequency) {
            return { freq: NO_PITCH, probability: 0 }
        }
        return { freq, probability: highestClarity }
    }
}
