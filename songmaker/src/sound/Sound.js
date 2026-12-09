import { SoundTrack } from './Track'
// import {RenderOffline} from './RenderOffline'
import * as Tone from 'tone'
import { Offline, Synth, Transport, Player, Time, Oscillator, Gain, Compressor, getDestination } from 'tone'
import { EventEmitter } from 'events'
import * as toWav from 'audiobuffer-to-wav'
import { TONAL_URLS } from '../data/SoundPalettes'

// The sum of all voices can go above full scale on loud beats, and the audio
// output then clips. A compressor with no attack, no knee, and a high ratio
// holds the peaks near this level. Tone's Limiter (3 ms attack, soft knee)
// lets the drum transients through.
const OUTPUT_LIMIT_DB = -3
const OUTPUT_LIMIT_RATIO = 20

// A DynamicsCompressorNode always adds a makeup gain of
// (1 / full-range gain) ^ 0.6, which makes the whole song louder. This gain
// (in dB) removes it, so the level below the threshold does not change.
const MAKEUP_COMPENSATION_DB = 0.6 * OUTPUT_LIMIT_DB * (1 - 1 / OUTPUT_LIMIT_RATIO)

function limitOutput(destination) {
    destination.chain(
        new Compressor({
            threshold: OUTPUT_LIMIT_DB,
            ratio: OUTPUT_LIMIT_RATIO,
            knee: 0,
            attack: 0,
            release: 0.1
        }),
        new Gain(MAKEUP_COMPENSATION_DB, 'decibels')
    )
}

function makeWavFromBuffer(buffer, id) {
    const anchor = document.createElement('a')
    document.body.appendChild(anchor)
    anchor.style = 'display: none'

    const wav = toWav.default(buffer._buffer)
    const blob = new window.Blob([new DataView(wav)], {
        type: 'audio/wav'
    })

    const url = window.URL.createObjectURL(blob)
    anchor.href = url
    anchor.download = id + '.wav'
    anchor.click()
    window.URL.revokeObjectURL(url)
}

export class Sound extends EventEmitter {
    constructor(options, midiData) {
        super()

        this.midiData = midiData
        this.options = options

        //make two tracks for each of the midi data tracks
        this.instrumentTrack = new SoundTrack(options, midiData.instrument, false)
        this.percussionTrack = new SoundTrack(options, midiData.percussion, true)

        Transport.loop = true
        Tone.context.lookAhead = 0.1
        Tone.context.updateInterval = 0.01

        limitOutput(getDestination())

        this.options.on('change', () => {
            Transport.bpm.value = this.options.tempo
            Transport.loopEnd = Time('4n') * this.options.totalBeats
        })
        Transport.loopEnd = Time('4n') * this.options.totalBeats

        this.bumpSound = new Player('audio/sfx/bump.mp3').toDestination()
        this.bumpSound.autostart = false
        this.bumpPlaying = false

        this.deleteSound = new Player('audio/sfx/delete.mp3').toDestination()
        this.deleteSound.autostart = false
    }


    downloadMidi() {
        const midi = this.midiData.encode(this.options)
        const url = window.URL.createObjectURL(midi)
        var a = document.createElement('a')
        document.body.appendChild(a)
        a.style = 'display: none'
        a.href = url
        a.download = 'song-maker.mid'
        a.click()
        window.URL.revokeObjectURL(url)
    }

    //just an alias for the midi data tempo
    set tempo(t) {
        this.options.tempo = t
        Transport.bpm.value = t
    }
    get tempo() {
        return this.options.tempo
    }

    set mute(m) {
        this.instrumentTrack.mute = m
    }
    get mute() {
        return this.instrumentTrack.mute
    }

    get position() {
        //return the normalized position of the transport
        if (Transport.state === 'started') {
            return Time(Transport.ticks, 'i') / Transport.loopEnd
        } else {
            return -1
        }
    }

    start(time = '+0.1', offset) {
        Transport.start(time, offset)
    }

    stop(time = Tone.now()) {
        Transport.stop(time)
    }

    clear() {
        this.instrumentTrack.clear()
        this.percussionTrack.clear()
    }

    playNote(...args) {
        this.instrumentTrack.playNote(...args)
    }

    resumeContext() {
        if (Tone.context.state !== 'running' && Tone.context.state !== 'closed') {
            Tone.context.resume()
        }
    }

    syncWithMidiTrack() {
        this.instrumentTrack.syncWithMidiTrack()
        this.percussionTrack.syncWithMidiTrack()
    }

    introBeep() {
        const quarterDur = Time('4n')
        const now = Tone.now() + 0.1
        const gainNode = new Gain().toMaster()
        const osc = new Oscillator().connect(gainNode)
        osc.start(now).stop(now + quarterDur * 2)
        osc.frequency.setValueAtTime('C5', now)
        osc.frequency.setValueAtTime('C6', now + quarterDur)

        const attackTime = 0.01
        const releaseTime = 0.1
        const maxVal = 0.5
        gainNode.gain.setValueAtTime(0, now)
        gainNode.gain.linearRampToValueAtTime(maxVal, now + attackTime)
        gainNode.gain.linearRampToValueAtTime(0, now + releaseTime)
        gainNode.gain.setValueAtTime(0, now + quarterDur)
        gainNode.gain.linearRampToValueAtTime(maxVal, now + quarterDur + attackTime)
        gainNode.gain.linearRampToValueAtTime(0, now + quarterDur + releaseTime)
        return now + quarterDur * 2
    }

    bump() {
        // TODO: make it so it doesn't stutter
        this.bumpSound.start()
    }

    playDelete() {
        this.deleteSound.start()
    }

    generateWave(id) {
        let songLength = 60 * this.options.totalBeats / this.options.tempo
        const tempo = this.options.tempo
        this.emit('export-start')

        Tone.Offline(async ({ transport, destination }) => {
            limitOutput(destination)
            // Set Transport BPM
            transport.bpm.value = tempo
            //play one of the samples when they all load
            let instrumentTrack = new SoundTrack(this.options, this.midiData.instrument, false, () => { }, true, true)
            let percussionTrack = new SoundTrack(this.options, this.midiData.percussion, true, () => { }, true, true)
            syncAndPlay()
            function syncAndPlay() {
                instrumentTrack.syncWithMidiTrack()
                percussionTrack.syncWithMidiTrack()
                // Start Transport
                transport.start()
            }
        }, songLength).then((buffer) => {
            makeWavFromBuffer(buffer, id)
            this.emit('export-complete')
            this.percussionTrack.instrument.reset()
            this.instrumentTrack.instrument.reset()
        })
    }
}
