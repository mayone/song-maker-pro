# Piano Roll

Piano Roll requires Node.js 22.15 or later and pnpm to build (tested with Node.js 26 and pnpm 12).

## Build

1. `pnpm install` to install all the dependencies
2. `pnpm build` to build the production code

## Run

1. `pnpm start` to run dev server locally
2. Go to http://localhost:9000/

To host the production build, serve `index.html`, `dist/` and `midi/` from a web server. A page opened from a `file://` URL can't load the other songs, because Chrome blocks those requests.
