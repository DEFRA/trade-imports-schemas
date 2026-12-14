import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { contextIncludesOfficial } from './context-chain.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(__dirname, '../..')
const GBN_AG_SAMPLES = resolve(REPO_ROOT, 'samples/imports/gb/gbn-ag/json')

const OFFICIAL_URL = 'https://vocabulary.uncefact.org/unece-context-D23B.jsonld'
const REPO_RAW_BASE = 'https://raw.githubusercontent.com/DEFRA/trade-imports-schemas'

test('a raw URL for this repository at a release tag resolves against the working tree and reaches the official context', async () => {
  const payloadExample = JSON.parse(await readFile(join(GBN_AG_SAMPLES, 'gbn-ag-v1-example.json'), 'utf-8'))

  assert.match(payloadExample['@context'], new RegExp(`^${REPO_RAW_BASE}/release-`))
  assert.equal(await contextIncludesOfficial(payloadExample['@context'], GBN_AG_SAMPLES, OFFICIAL_URL), true)
})

test('a raw URL for this repository whose path climbs out of the checkout reaches nothing', async () => {
  const outsideDir = await mkdtemp(join(tmpdir(), 'context-chain-'))
  try {
    const outsideContext = join(outsideDir, 'planted.context.jsonld')
    await writeFile(outsideContext, JSON.stringify({ '@context': OFFICIAL_URL }), 'utf-8')

    const climbingUrl = `${REPO_RAW_BASE}/main/${relative(REPO_ROOT, outsideContext)}`

    assert.equal(await contextIncludesOfficial(climbingUrl, GBN_AG_SAMPLES, OFFICIAL_URL), false)
  } finally {
    await rm(outsideDir, { recursive: true, force: true })
  }
})
