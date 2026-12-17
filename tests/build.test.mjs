import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { access, chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { APPS } from '../scripts/apps.mjs'
import { assemble, buildApps, checkPnpm, main, pnpmVersionFrom, runOrThrow } from '../scripts/site-build.mjs'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

async function exists(path) {
  return access(path).then(() => true, () => false)
}

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'music-pro-build-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

async function fixture(t) {
  const root = await tempDir(t)
  const files = {
    'package.json': JSON.stringify({ packageManager: 'pnpm@12.29.0' }),
    'apps/songmaker/dist/index.html': 'song maker',
    'apps/songmaker/dist/build/main.js': '',
    'apps/arpeggios/index.html': 'arpeggios',
    'apps/arpeggios/dist/build/Main.js': '',
    'apps/arpeggios/audio/a.mp3': '',
    'apps/arpeggios/LICENSE': '',
    'apps/arpeggios/node_modules/x.js': '',
    'apps/pianoroll/index.html': 'piano roll',
    'apps/pianoroll/dist/build/PianoRoll.js': '',
    'apps/pianoroll/midi/a.json': '',
    'apps/pianoroll/LICENSE': '',
    'site/index.html': 'landing',
  }
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), body)
  }
  return { root, dirs: { appsDir: join(root, 'apps'), siteDir: join(root, 'site'), outDir: join(root, 'out'), apps: APPS } }
}

test('pnpmVersionFrom reads the pnpm version', () => {
  assert.equal(pnpmVersionFrom({ packageManager: 'pnpm@12.29.0' }), '12.29.0')
})

test('pnpmVersionFrom reads the pnpm version in front of an integrity hash', () => {
  assert.equal(pnpmVersionFrom({ packageManager: 'pnpm@12.29.0+sha512.abc123' }), '12.29.0')
})

test('pnpmVersionFrom rejects a package.json without packageManager', () => {
  assert.throws(() => pnpmVersionFrom({}))
})

test('pnpmVersionFrom rejects another package manager and a version range', () => {
  for (const packageManager of ['yarn@4.0.0', 'pnpm@12', 'pnpm@^12.29.0', 'pnpm@12.29.0sha512.abc']) {
    assert.throws(() => pnpmVersionFrom({ packageManager }), packageManager)
  }
})

test('runOrThrow returns when the command succeeds', () => {
  runOrThrow(process.execPath, ['-e', ''], { cwd: repoRoot })
})

test('runOrThrow reports the exit code of a failed command', () => {
  assert.throws(() => runOrThrow(process.execPath, ['-e', 'process.exit(3)'], { cwd: repoRoot }), /exit code 3/)
})

test('runOrThrow reports a command that is not installed', () => {
  assert.throws(() => runOrThrow('music-pro-no-such-command', ['build'], { cwd: repoRoot }), /ENOENT/)
})

test('runOrThrow reports the signal that killed the command', () => {
  assert.throws(() => runOrThrow(process.execPath, ['-e', 'process.kill(process.pid, "SIGTERM")'], { cwd: repoRoot }), /: killed by SIGTERM$/)
})

test('checkPnpm asks for the pnpm version in each app folder', () => {
  const asked = []
  checkPnpm({ appsDir: '/repo/apps', apps: APPS, expected: '12.29.0', versionIn: (cwd) => (asked.push(cwd), '12.29.0'), log: () => {} })
  assert.deepEqual(asked, ['/repo/apps/songmaker', '/repo/apps/arpeggios', '/repo/apps/pianoroll'])
})

test('checkPnpm fails when another pnpm runs in an app folder', () => {
  const versionIn = (cwd) => (cwd.endsWith('pianoroll') ? '11.0.0' : '12.29.0')
  assert.throws(
    () => checkPnpm({ appsDir: '/repo/apps', apps: APPS, expected: '12.29.0', versionIn, log: () => {} }),
    /pnpm 11\.0\.0 runs in apps\/pianoroll, but package\.json asks for pnpm 12\.29\.0/,
  )
})

test('APPS lists the three apps that go online', () => {
  assert.deepEqual(APPS.map((app) => app.name), ['songmaker', 'arpeggios', 'pianoroll'])
})

test('every app that has a LICENSE ships it at /<app>/LICENSE', async () => {
  const appsDir = join(repoRoot, 'apps')
  for (const { name, copy } of APPS) {
    const ships = copy.some(({ from, to = from }) => from === 'LICENSE' && to === 'LICENSE')
    assert.equal(ships, await exists(join(appsDir, name, 'LICENSE')), name)
  }
})

test('Song Maker is built for /songmaker/', async () => {
  const config = await readFile(join(repoRoot, 'apps/songmaker/webpack.config.js'), 'utf8')
  assert.deepEqual(config.match(/publicPath:.*/g), ["publicPath: '/songmaker/',"])
})

test('assemble puts the site and what each app page loads into out/', async (t) => {
  const { root, dirs } = await fixture(t)
  await assemble(dirs)
  assert.equal(await readFile(join(root, 'out/index.html'), 'utf8'), 'landing')
  assert.equal(await readFile(join(root, 'out/songmaker/index.html'), 'utf8'), 'song maker')
  assert.equal(await readFile(join(root, 'out/arpeggios/index.html'), 'utf8'), 'arpeggios')
  assert.equal(await readFile(join(root, 'out/pianoroll/index.html'), 'utf8'), 'piano roll')
  for (const path of [
    'out/songmaker/build/main.js',
    'out/arpeggios/dist/build/Main.js', 'out/arpeggios/audio/a.mp3', 'out/arpeggios/LICENSE',
    'out/pianoroll/dist/build/PianoRoll.js', 'out/pianoroll/midi/a.json', 'out/pianoroll/LICENSE',
  ]) {
    assert.ok(await exists(join(root, path)), path)
  }
  for (const path of ['out/arpeggios/node_modules', 'out/songmaker/dist']) {
    assert.ok(!(await exists(join(root, path))), path)
  }
})

test('assemble removes files from an earlier build', async (t) => {
  const { root, dirs } = await fixture(t)
  await mkdir(join(root, 'out'), { recursive: true })
  await writeFile(join(root, 'out/stale.txt'), '')
  await assemble(dirs)
  assert.ok(!(await exists(join(root, 'out/stale.txt'))))
})

test('assemble fails when a listed path is missing', async (t) => {
  const { root, dirs } = await fixture(t)
  await rm(join(root, 'apps/arpeggios/audio'), { recursive: true })
  await assert.rejects(assemble(dirs), /arpeggios\/audio/)
})

test('buildApps installs from the lockfile, then builds, in each app folder', () => {
  const calls = []
  buildApps({ appsDir: '/repo/apps', apps: APPS.slice(0, 2), run: (command, args, { cwd }) => calls.push([command, args, cwd]) })
  assert.deepEqual(calls, [
    ['pnpm', ['install', '--frozen-lockfile'], '/repo/apps/songmaker'],
    ['pnpm', ['build'], '/repo/apps/songmaker'],
    ['pnpm', ['install', '--frozen-lockfile'], '/repo/apps/arpeggios'],
    ['pnpm', ['build'], '/repo/apps/arpeggios'],
  ])
})

test('main checks pnpm, builds every app, then assembles out/', async (t) => {
  const { root } = await fixture(t)
  const steps = []
  await main({
    root,
    versionIn: (cwd) => (steps.push(`version ${cwd.slice(root.length)}`), '12.29.0'),
    run: (command, args, { cwd }) => steps.push(`${command} ${args[0]} ${cwd.slice(root.length)}`),
    log: () => {},
  })
  assert.deepEqual(steps, [
    'version /apps/songmaker', 'version /apps/arpeggios', 'version /apps/pianoroll',
    'pnpm install /apps/songmaker', 'pnpm build /apps/songmaker',
    'pnpm install /apps/arpeggios', 'pnpm build /apps/arpeggios',
    'pnpm install /apps/pianoroll', 'pnpm build /apps/pianoroll',
  ])
  assert.equal(await readFile(join(root, 'out/pianoroll/index.html'), 'utf8'), 'piano roll')
})

test('main builds nothing when the wrong pnpm runs', async (t) => {
  const { root } = await fixture(t)
  const runs = []
  await assert.rejects(main({ root, versionIn: () => '11.0.0', run: (...call) => runs.push(call), log: () => {} }), /asks for pnpm 12\.29\.0/)
  assert.deepEqual(runs, [])
  assert.ok(!(await exists(join(root, 'out'))))
})

test('node scripts/build.mjs runs the build and stops at a wrong pnpm', async (t) => {
  const { root } = await fixture(t)
  for (const path of ['scripts', 'package.json']) await cp(join(repoRoot, path), join(root, path), { recursive: true })
  const bin = await tempDir(t)
  await writeFile(join(bin, 'pnpm'), '#!/bin/sh\necho 0.0.0\n')
  await chmod(join(bin, 'pnpm'), 0o755)
  const result = spawnSync(process.execPath, [join(root, 'scripts/build.mjs')], { env: { PATH: bin }, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /pnpm 0\.0\.0 runs in apps\/songmaker, but package\.json asks for pnpm \d+\.\d+\.\d+/)
  assert.ok(!(await exists(join(root, 'out'))))
})
