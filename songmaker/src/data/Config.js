export const TITLE = 'Song Maker'

export const PulsesPerQuarter = 960

// export const SITE_URL_PATH = '/Song-Maker'
export const SITE_URL_PATH = ''

// Songs are saved to and loaded from the live Song Maker. Its endpoints do not
// allow cross-origin requests, so the dev server forwards these same-origin
// paths to it (see devServer.proxy in webpack.config.js).
export const LIVE_SITE_URL = 'https://musiclab.chromeexperiments.com/Song-Maker'

export const SAVE_URL_PATH = '/Song-Maker/save'

export const MIDI_URL_PATH = `${SITE_URL_PATH}/midi`

export const DATA_URL_PATH = '/Song-Maker/data'

export const MIDI_FILES_URL_PATH = '/song-maker-midifiles-prod'

export const NOTE_CONFIDENCE_THRESHOLD = 0.995
