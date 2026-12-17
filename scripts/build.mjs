import { fileURLToPath } from 'node:url'
import { main } from './site-build.mjs'

try {
  await main({ root: fileURLToPath(new URL('..', import.meta.url)) })
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
