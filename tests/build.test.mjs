import { test } from 'node:test'
import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { APPS } from '../scripts/apps.mjs'
import { assemble, buildApps, pnpmVersionFrom } from '../scripts/build.mjs'

const apps = [
  { name: 'songmaker', copy: [{ from: 'dist', to: '.' }] },
  { name: 'arpeggios', copy: [{ from: 'index.html' }, { from: 'dist' }, { from: 'audio' }] },
]

async function exists(path) {
  return access(path).then(() => true, () => false)
}

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'music-pro-build-'))
  const files = {
    'apps/songmaker/dist/index.html': 'song maker',
    'apps/songmaker/dist/build/main.js': '',
    'apps/arpeggios/index.html': 'arpeggios',
    'apps/arpeggios/dist/build/Main.js': '',
    'apps/arpeggios/audio/a.mp3': '',
    'apps/arpeggios/node_modules/x.js': '',
    'site/index.html': 'landing',
  }
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), body)
  }
  return { root, dirs: { appsDir: join(root, 'apps'), siteDir: join(root, 'site'), outDir: join(root, 'out'), apps } }
}

test('pnpmVersionFrom reads the pnpm version', () => {
  assert.equal(pnpmVersionFrom({ packageManager: 'pnpm@12.29.0' }), '12.29.0')
})

test('pnpmVersionFrom rejects a package.json without packageManager', () => {
  assert.throws(() => pnpmVersionFrom({}))
})

test('APPS lists the three apps that go online', () => {
  assert.deepEqual(APPS.map((app) => app.name), ['songmaker', 'arpeggios', 'pianoroll'])
})

test('every app that has a LICENSE ships it at /<app>/LICENSE', async () => {
  const appsDir = fileURLToPath(new URL('../apps', import.meta.url))
  for (const { name, copy } of APPS) {
    const ships = copy.some(({ from, to = from }) => from === 'LICENSE' && to === 'LICENSE')
    assert.equal(ships, await exists(join(appsDir, name, 'LICENSE')), name)
  }
})

test('assemble copies the site and each app into out/<app>/', async () => {
  const { root, dirs } = await fixture()
  await assemble(dirs)
  for (const path of ['out/songmaker/build/main.js', 'out/arpeggios/dist/build/Main.js', 'out/arpeggios/audio/a.mp3']) {
    assert.ok(await exists(join(root, path)), path)
  }
  assert.equal(await readFile(join(root, 'out/index.html'), 'utf8'), 'landing')
  assert.equal(await readFile(join(root, 'out/songmaker/index.html'), 'utf8'), 'song maker')
  assert.equal(await readFile(join(root, 'out/arpeggios/index.html'), 'utf8'), 'arpeggios')
  for (const path of ['out/arpeggios/node_modules', 'out/songmaker/dist']) {
    assert.ok(!(await exists(join(root, path))), path)
  }
  await rm(root, { recursive: true })
})

test('assemble removes files from an earlier build', async () => {
  const { root, dirs } = await fixture()
  await mkdir(join(root, 'out'), { recursive: true })
  await writeFile(join(root, 'out/stale.txt'), '')
  await assemble(dirs)
  assert.ok(!(await exists(join(root, 'out/stale.txt'))))
  await rm(root, { recursive: true })
})

test('assemble fails when a listed path is missing', async () => {
  const { root, dirs } = await fixture()
  await rm(join(root, 'apps/arpeggios/audio'), { recursive: true })
  await assert.rejects(assemble(dirs), /arpeggios\/audio/)
  await rm(root, { recursive: true })
})

test('buildApps installs from the lockfile, then builds, in each app folder', () => {
  const calls = []
  buildApps({ appsDir: '/repo/apps', apps, run: (command, args, { cwd }) => calls.push([command, args, cwd]) })
  assert.deepEqual(calls, [
    ['pnpm', ['install', '--frozen-lockfile'], '/repo/apps/songmaker'],
    ['pnpm', ['build'], '/repo/apps/songmaker'],
    ['pnpm', ['install', '--frozen-lockfile'], '/repo/apps/arpeggios'],
    ['pnpm', ['build'], '/repo/apps/arpeggios'],
  ])
})
