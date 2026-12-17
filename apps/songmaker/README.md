## Prerequisites
- Song Maker requires Node.js and pnpm to build (tested with Node.js 26 and pnpm 12)

---

## Build

#### Install dependencies
- `pnpm install` to install all the dependencies

#### Build
- `pnpm [dev|build]` to build for development/production into `dist/`
    - The page loads its files from `/songmaker/` (`/songmaker/build/main.js`, `/songmaker/audio/...`), so serve the contents of `dist/` at `/songmaker/` on a web server instead of opening `dist/index.html` as a file. `pnpm build` at the repo root puts them there in `out/`

---

#### Run on Dev Server
- `pnpm start`, then open http://localhost:9000/songmaker/ (http://localhost:9000/ redirects there)
- **Save** stores the song on the live Song Maker (https://musiclab.chromeexperiments.com/Song-Maker/). The share link and the embed code point at the site you saved from (here http://localhost:9000/songmaker/song/<id>), so they open only while this server runs
    - Saved songs are public, and this project has no way to delete them
- Open http://localhost:9000/songmaker/song/<id> to play a saved song with this build
- The dev server and the Vercel deployment (`vercel.json` at the repo root) forward the save and load requests to the live site, so a build served from `dist/` by any other server cannot save or load songs
