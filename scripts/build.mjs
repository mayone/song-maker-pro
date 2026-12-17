import { execFileSync, spawnSync } from 'node:child_process'
import { access, cp, mkdir, readFile, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { APPS } from './apps.mjs'

export function pnpmVersionFrom(packageJson) {
  const match = /^pnpm@(\d+\.\d+\.\d+)$/.exec(packageJson.packageManager ?? '')
  if (!match) throw new Error('package.json needs "packageManager": "pnpm@<version>"')
  return match[1]
}

function runOrThrow(command, args, options) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed in ${options.cwd}`)
}

export function buildApps({ appsDir, apps, run = runOrThrow }) {
  for (const { name } of apps) {
    const cwd = join(appsDir, name)
    run('pnpm', ['install', '--frozen-lockfile'], { cwd })
    run('pnpm', ['build'], { cwd })
  }
}

export async function assemble({ appsDir, siteDir, outDir, apps }) {
  await rm(outDir, { recursive: true, force: true })
  await cp(siteDir, outDir, { recursive: true })
  for (const { name, copy } of apps) {
    for (const { from, to = from } of copy) {
      const source = join(appsDir, name, from)
      await access(source).catch(() => {
        throw new Error(`missing ${name}/${from}`)
      })
      const target = join(outDir, name, to)
      await mkdir(dirname(target), { recursive: true })
      await cp(source, target, { recursive: true })
    }
  }
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const appsDir = join(root, 'apps')
  const expected = pnpmVersionFrom(JSON.parse(await readFile(join(root, 'package.json'), 'utf8')))
  for (const { name } of APPS) {
    // At the repo root pnpm switches itself to the packageManager version, so
    // check the pnpm that actually runs in each app folder.
    const actual = execFileSync('pnpm', ['--version'], { cwd: join(appsDir, name), encoding: 'utf8' }).trim()
    console.log(`pnpm ${actual} in apps/${name}`)
    if (actual !== expected) {
      console.error(`pnpm ${actual} runs in apps/${name}, but package.json asks for pnpm ${expected}`)
      process.exit(1)
    }
  }
  buildApps({ appsDir, apps: APPS })
  await assemble({ appsDir, siteDir: join(root, 'site'), outDir: join(root, 'out'), apps: APPS })
}
