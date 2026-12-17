import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html = await readFile(new URL('../site/index.html', import.meta.url), 'utf8')

test('links to the three apps', () => {
  for (const href of ['/songmaker/', '/arpeggios/', '/pianoroll/']) assert.ok(html.includes(`href="${href}"`), href)
})

test('says it is not an official Google product and links the original', () => {
  assert.ok(html.includes('This is not an official Google product.'))
  assert.ok(html.includes('href="https://musiclab.chromeexperiments.com"'))
})

test('links the source code and the licenses', () => {
  assert.ok(html.includes('href="https://github.com/mayone/music-pro"'))
  assert.ok(html.includes('href="https://github.com/mayone/music-pro#licenses"'))
})

test('is in English', () => assert.ok(html.includes('<html lang="en">')))
