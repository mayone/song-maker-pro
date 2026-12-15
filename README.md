# Music Pro

Music experiments you can play in the browser. Adapted from Google Creative Lab's [Chrome Music Lab](https://musiclab.chromeexperiments.com). This is not an official Google product.

## Apps

| Folder | Experiment | Build | Source |
|---|---|---|---|
| `apps/songmaker` | Song Maker | pnpm + webpack | Restored from the live Song Maker site |
| `apps/arpeggios` | Arpeggios | pnpm + webpack | googlecreativelab/chrome-music-lab at `fd9aa84` |
| `apps/pianoroll` | Piano Roll | pnpm + webpack | googlecreativelab/chrome-music-lab at `fd9aa84`; the app code follows the live site since [#18](https://github.com/mayone/music-pro/pull/18) |
| `apps/melodymaker` | Melody Maker | webpack, old toolchain | googlecreativelab/chrome-music-lab at `fd9aa84` |
| `apps/soundwaves` | Sound Waves | gulp, old toolchain | googlecreativelab/chrome-music-lab at `fd9aa84` |

Each app has its own `package.json`. Song Maker, Arpeggios and Piano Roll build with pnpm from their own lockfile. Melody Maker and Sound Waves still use their old toolchains and are not built or deployed yet; see [#22](https://github.com/mayone/music-pro/issues/22). To build and run an app, see the README in its folder.

### Arpeggios

An arpeggio is a chord played one note at a time. This experiment lets you play arpeggios in different patterns. Tap the wheel to explore major and minor chords.

### Melody Maker

Grids like this one are a common interface for creating melodies. Time moves left to right and pitch goes up to down. Tap to add notes, then use the buttons on the bottom to play and change your melody.

### Piano Roll

Originally, a piano roll was a roll of paper that you fed into a self-playing piano to make it play a piece. This experiment is inspired by piano rolls. You can watch the notes flow by, scrub it back and forth, and change the sounds.

### Sound Waves

Sounds travel through the air like waves through water – but a lot faster. The blue dots represent air molecules bouncing back and forth as sound travels through them. Tap the magnifying glass to zoom in and see a red line graphing the position of one molecule, tracing the shape of the wave.

## Build the site

The site needs Node.js 26 and pnpm 12.29.0. `pnpm build` at the repo root builds Song Maker, Arpeggios and Piano Roll and puts the whole site, with the landing page from `site/`, into `out/`. `pnpm test` runs the tests in `tests/`.

## Licenses

- `apps/arpeggios`, `apps/melodymaker`, `apps/soundwaves`: code from googlecreativelab/chrome-music-lab at `fd9aa84`, Apache License 2.0 (see `LICENSE` in each folder). The libraries under `third_party/` keep their own licenses (MIT; see the license file or `package.json` in each one). `apps/arpeggios/audio/` and `apps/arpeggios/fonts/` were copied from the Chrome Music Lab site in [#15](https://github.com/mayone/music-pro/pull/15); their license has not been checked.
- `apps/pianoroll`: based on Apache-2.0 code from googlecreativelab/chrome-music-lab at `fd9aa84` (see `apps/pianoroll/LICENSE`). Since [#18](https://github.com/mayone/music-pro/pull/18) the app code follows the live site's code, with fixes from [#20](https://github.com/mayone/music-pro/pull/20). 20 of the 22 JavaScript files under `app/` carry Google's Apache-2.0 header. `app/interface/Overlay.js` has no header, as in upstream. `app/Touchstart.js` came from the live site and carries no license notice.
- `apps/songmaker`: no open-source license. The code was restored from the live Song Maker site; Song Maker is not in Google's open-source chrome-music-lab repository.

## Credits

Arpeggios, Melody Maker, Piano Roll and Sound Waves come from [googlecreativelab/chrome-music-lab at `fd9aa84`](https://github.com/googlecreativelab/chrome-music-lab/tree/fd9aa84c7568b98f0c4a3ff6c742d98248bb14ed). Thanks to its collaborators [@tambien](https://github.com/tambien), [@ericrosenbaum](https://github.com/ericrosenbaum), [@theceremony](https://github.com/theceremony), [@marklundin](https://github.com/marklundin), [@alexanderchen](https://github.com/alexanderchen), [@borismus](https://github.com/borismus), [@bretmorris](https://github.com/bretmorris), [@gdenisov](https://github.com/gdenisov), [@jasonfarrell](https://github.com/jasonfarrell) and [@jennicheung](https://github.com/jennicheung).
