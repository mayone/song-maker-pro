import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { APPS } from '../scripts/apps.mjs'

const { routes } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))

function responseHeaders(route) {
  const sets = (route.transforms ?? []).filter((transform) => transform.type === 'response.headers' && transform.op === 'set')
  return Object.fromEntries(sets.map((transform) => [transform.target.key.toLowerCase(), transform.args]))
}

const siteFiles = new Set(['/index.html', ...APPS.map(({ name }) => `/${name}/index.html`)])

function fileFor(pathname) {
  return [pathname, `${pathname.replace(/\/$/, '')}/index.html`].find((candidate) => siteFiles.has(candidate))
}

function isExternal(dest) {
  return Boolean(dest) && !/^\/(?!\/)/.test(dest)
}

function resolve(method, url) {
  const { pathname, search } = new URL(url, 'https://site.test')
  for (const route of routes) {
    if (route.handle) {
      assert.equal(route.handle, 'filesystem')
      const file = fileFor(pathname)
      if (file) return { file }
      continue
    }
    if (route.methods && !route.methods.includes(method)) continue
    const match = new RegExp(route.src, 'i').exec(pathname)
    if (!match) continue
    const fill = (value) => value?.replace(/\$(\d+)/g, (_, n) => match[Number(n)])
    const dest = fill(route.dest)
    const location = fill(route.headers?.Location)
    return {
      dest: isExternal(dest) ? dest + search : dest,
      status: route.status,
      location: location && location + search,
      responseHeaders: responseHeaders(route),
    }
  }
  return null
}

function forwarded(result) {
  return isExternal(result?.dest)
}

const forwardRoutes = routes.filter((route) => isExternal(route.dest))

test('forwards a save to the live Song Maker', () => {
  assert.equal(resolve('POST', '/Song-Maker/save').dest, 'https://musiclab.chromeexperiments.com/Song-Maker/save')
})

test('forwards song data for a numeric id', () => {
  assert.equal(resolve('POST', '/Song-Maker/data/6050462171791360').dest, 'https://musiclab.chromeexperiments.com/Song-Maker/data/6050462171791360')
})

test('forwards a MIDI file for a numeric id', () => {
  assert.equal(resolve('GET', '/song-maker-midifiles-prod/6050462171791360.mid').dest, 'https://storage.googleapis.com/song-maker-midifiles-prod/6050462171791360.mid')
})

test('forwards nothing else', () => {
  for (const [method, path] of [
    ['GET', '/Song-Maker/save'], ['POST', '/Song-Maker/save/x'], ['POST', '/Song-Maker/data/'],
    ['POST', '/Song-Maker/data/abc'], ['POST', '/Song-Maker/data/1/x'], ['GET', '/Song-Maker/data/1'],
    ['GET', '/song-maker-midifiles-prod/abc.html'], ['GET', '/song-maker-midifiles-prod/1.mid/x'],
    ['GET', '/song-maker-midifiles-prod/1.midx'], ['GET', '/song-maker-midifiles-prodx/1.mid'],
    ['GET', '/song-maker-midifiles-prod/1%2F..%2Fx.mid'], ['POST', '/song-maker-midifiles-prod/1.mid'],
  ]) {
    assert.ok(!forwarded(resolve(method, path)), `${method} ${path}`)
  }
})

test('has exactly three forwarding routes', () => {
  assert.equal(forwardRoutes.length, 3)
})

test('deletes the cookie header on every forwarded request', () => {
  for (const route of forwardRoutes) {
    const requestTransforms = route.transforms.filter((transform) => transform.type === 'request.headers')
    assert.deepEqual(requestTransforms, [{ type: 'request.headers', op: 'delete', target: { key: 'cookie' } }])
  }
})

test('keeps every forwarded response from running as a page on the site', () => {
  for (const [method, path] of [
    ['POST', '/Song-Maker/save'],
    ['POST', '/Song-Maker/data/6050462171791360'],
    ['GET', '/song-maker-midifiles-prod/6050462171791360.mid'],
  ]) {
    const { responseHeaders } = resolve(method, path)
    assert.equal(responseHeaders['content-security-policy'], 'sandbox', `${method} ${path}`)
    assert.equal(responseHeaders['x-content-type-options'], 'nosniff', `${method} ${path}`)
  }
})

test('labels forwarded song data as JSON instead of the HTML type Google sends', () => {
  assert.equal(resolve('POST', '/Song-Maker/data/6050462171791360').responseHeaders['content-type'], 'application/json')
})

test('redirects an app folder without the trailing slash and keeps the query', () => {
  for (const app of ['songmaker', 'arpeggios', 'pianoroll']) {
    for (const [path, location] of [[`/${app}`, `/${app}/`], [`/${app}?x=1`, `/${app}/?x=1`]]) {
      const result = resolve('GET', path)
      assert.equal(result.status, 308, path)
      assert.equal(result.location, location, path)
    }
  }
})

test('redirects an app folder in another case to the lowercase folder', () => {
  for (const [path, location] of [['/SongMaker', '/songmaker/'], ['/ARPEGGIOS', '/arpeggios/'], ['/PianoRoll', '/pianoroll/']]) {
    assert.equal(resolve('GET', path).location, location, path)
  }
})

test('serves the page of an app folder with its trailing slash, with or without a query', () => {
  for (const app of ['songmaker', 'arpeggios', 'pianoroll']) {
    for (const path of [`/${app}/`, `/${app}/index.html`, `/${app}/?x=1`]) {
      assert.deepEqual(resolve('GET', path), { file: `/${app}/index.html` }, path)
    }
  }
})

test('forwards the query of a forwarded request, because Vercel matches only the pathname', () => {
  assert.equal(
    resolve('GET', '/song-maker-midifiles-prod/6050462171791360.mid?x=1').dest,
    'https://storage.googleapis.com/song-maker-midifiles-prod/6050462171791360.mid?x=1',
  )
})

test('serves Song Maker for song and embed links', () => {
  for (const path of ['/songmaker/song/6050462171791360', '/songmaker/embed/6050462171791360', '/songmaker/song/6050462171791360/', '/songmaker/song/6050462171791360?x=1']) {
    assert.equal(resolve('GET', path).dest, '/songmaker/index.html', path)
  }
})

test('does not serve Song Maker for a song or embed link without a numeric id', () => {
  for (const path of ['/songmaker/song/abc', '/songmaker/embed/abc', '/songmaker/song/12a', '/songmaker/song/', '/songmaker/embed/']) {
    assert.equal(resolve('GET', path), null, path)
  }
})

test('checks real files before the Song Maker fallback', () => {
  const filesystem = routes.findIndex((route) => route.handle === 'filesystem')
  const fallback = routes.findIndex((route) => route.dest === '/songmaker/index.html')
  const lastForward = routes.findLastIndex((route) => isExternal(route.dest))
  assert.ok(lastForward < filesystem && filesystem < fallback)
})
