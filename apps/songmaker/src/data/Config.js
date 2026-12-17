export const TITLE = 'Song Maker'

export const PulsesPerQuarter = 960

// export const SITE_URL_PATH = '/Song-Maker'
export const SITE_URL_PATH = '/songmaker'

// Songs are saved to and loaded from the live Song Maker, which allows no
// cross-origin requests. The dev server (devServer.proxy in webpack.config.js)
// and Vercel (routes in the root vercel.json) forward these paths to it.
export const SAVE_URL_PATH = '/Song-Maker/save'

export const MIDI_URL_PATH = `${SITE_URL_PATH}/midi`

export const DATA_URL_PATH = '/Song-Maker/data'

export const MIDI_FILES_URL_PATH = '/song-maker-midifiles-prod'

export const NOTE_CONFIDENCE_THRESHOLD = 0.995
