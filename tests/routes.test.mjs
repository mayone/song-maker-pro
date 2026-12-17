import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const { routes } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))

function responseHeaders(route) {
  const sets = (route.transforms ?? []).filter((transform) => transform.type === 'response.headers' && transform.op === 'set')
  return Object.fromEntries(sets.map((transform) => [transform.target.key.toLowerCase(), transform.args]))
}

function resolve(method, path) {
  for (const route of routes) {
    if (route.handle) continue
    if (route.methods && !route.methods.includes(method)) continue
    const match = new RegExp(route.src, 'i').exec(path)
    if (!match) continue
    const fill = (value) => value?.replace(/\$(\d+)/g, (_, n) => match[Number(n)])
    return { dest: fill(route.dest), status: route.status, location: fill(route.headers?.Location), responseHeaders: responseHeaders(route) }
  }
  return null
}

function forwarded(result) {
  return Boolean(result?.dest?.startsWith('https://'))
}

const forwardRoutes = routes.filter((route) => route.dest?.startsWith('https://'))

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

test('redirects an app folder without the trailing slash', () => {
  for (const app of ['songmaker', 'arpeggios', 'pianoroll']) {
    const result = resolve('GET', `/${app}`)
    assert.equal(result.status, 308)
    assert.equal(result.location, `/${app}/`)
  }
})

test('redirects an app folder in another case to the lowercase folder', () => {
  for (const [path, location] of [['/SongMaker', '/songmaker/'], ['/ARPEGGIOS', '/arpeggios/'], ['/PianoRoll', '/pianoroll/']]) {
    assert.equal(resolve('GET', path).location, location, path)
  }
})

test('does not redirect an app folder with its trailing slash or a file in it', () => {
  for (const app of ['songmaker', 'arpeggios', 'pianoroll']) {
    for (const path of [`/${app}/`, `/${app}/index.html`]) assert.equal(resolve('GET', path), null, path)
  }
})

test('serves Song Maker for song and embed links', () => {
  for (const path of ['/songmaker/song/6050462171791360', '/songmaker/embed/6050462171791360', '/songmaker/song/6050462171791360/']) {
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
  const lastForward = routes.findLastIndex((route) => route.dest?.startsWith('https://'))
  assert.ok(lastForward < filesystem && filesystem < fallback)
})
