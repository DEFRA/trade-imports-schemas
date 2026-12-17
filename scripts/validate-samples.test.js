import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { releaseIdentifierProblems } from './validate-samples.js'
import { NOTIFICATION_EVENTS, eventSampleFilename } from './lib/gbn-ag-events.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const EVENT_SAMPLES = resolve(ROOT, 'samples/imports/gb/gbn-ag/json/events')
const PAYLOAD_SAMPLES = resolve(ROOT, 'samples/imports/gb/gbn-ag/json')

const readJson = (path) => JSON.parse(readFileSync(path, 'utf-8'))

const DELETED_EVENT_SAMPLE = eventSampleFilename('deleted')

const EVENT_SAMPLE_NAMES = NOTIFICATION_EVENTS.map(eventSampleFilename)

const SAMPLES_OF_ONE_NOTIFICATION = EVENT_SAMPLE_NAMES.filter((name) => name !== DELETED_EVENT_SAMPLE)

const readEventSample = (name) => readJson(resolve(EVENT_SAMPLES, name))

const notificationReferenceOf = (sample) => sample.data.exchangedDocument.identifier

const SCHEMA_ENTRY = {
  path: resolve(ROOT, 'schemas/profiles/imports/gb/events/gbn-ag-event-notification-submitted-v1.schema.json'),
  schema: { version: '1.0.0' }
}

const RELEASED_SCHEMA_URI =
  'https://raw.githubusercontent.com/DEFRA/trade-imports-schemas/release-gbn-ag-20261111-01/schemas/profiles/imports/gb/events/gbn-ag-event-notification-submitted-v1.schema.json'

const sampleNaming = (schemaUri, schemaVersion = '1.0.0') => ({
  metadata: { correlationId: 'cid', schemaVersion, schemaUri }
})

const problemsFor = (sample, schemaEntry = SCHEMA_ENTRY) =>
  releaseIdentifierProblems(sample, 'samples/a-sample.json', schemaEntry)

test('a schema URI at a release tag, naming the schema the sample declares, raises no problem', () => {
  assert.deepEqual(problemsFor(sampleNaming(RELEASED_SCHEMA_URI)), [])
})

test('a schema URI at a branch ref, at the blob host, or naming another schema is refused', () => {
  const branchRef = RELEASED_SCHEMA_URI.replace('release-gbn-ag-20261111-01', 'main')
  const blobHost = RELEASED_SCHEMA_URI
    .replace('raw.githubusercontent.com', 'github.com')
    .replace('/release-gbn-ag-20261111-01/', '/blob/release-gbn-ag-20261111-01/')
  const anotherSchema = RELEASED_SCHEMA_URI.replace('submitted', 'deleted')

  for (const [label, schemaUri] of [['branch ref', branchRef], ['blob host', blobHost], ['another schema', anotherSchema]]) {
    const problems = problemsFor(sampleNaming(schemaUri))
    assert.equal(problems.length, 1, `expected one problem for the ${label}, got ${JSON.stringify(problems)}`)
    assert.match(problems[0], /metadata\.schemaUri/)
    assert.match(problems[0], /schemas\/profiles\/imports\/gb\/events\/gbn-ag-event-notification-submitted-v1\.schema\.json/)
  }
})

test('a declared schema version that differs from the schema it names is refused, naming that schema', () => {
  const problems = problemsFor(sampleNaming(RELEASED_SCHEMA_URI, '1.0.1'))
  assert.equal(problems.length, 1, JSON.stringify(problems))
  assert.match(problems[0], /metadata\.schemaVersion is "1\.0\.1", expected "1\.0\.0"/)
  assert.match(problems[0], /gbn-ag-event-notification-submitted-v1\.schema\.json/)
})

test('a schema with no version keyword is refused, naming the schema to add it to', () => {
  const problems = problemsFor(sampleNaming(RELEASED_SCHEMA_URI), { ...SCHEMA_ENTRY, schema: {} })
  assert.equal(problems.length, 1, JSON.stringify(problems))
  assert.match(problems[0], /has no "version" keyword/)
  assert.match(problems[0], /gbn-ag-event-notification-submitted-v1\.schema\.json/)
})

test('every GBN-AG event sample ends its compound key with the reference its own payload carries', () => {
  for (const name of EVENT_SAMPLE_NAMES) {
    const sample = readEventSample(name)
    assert.equal(
      sample.aggregateId,
      `Imports.Notification.GBN-AG.${notificationReferenceOf(sample)}`,
      `${name}'s compound key and payload identifier name different notifications`
    )
  }
})

test('the samples of one notification share its reference, and the deleted event carries another', () => {
  const [first, ...rest] = SAMPLES_OF_ONE_NOTIFICATION.map((name) => notificationReferenceOf(readEventSample(name)))
  for (const [index, reference] of rest.entries()) {
    assert.equal(
      reference,
      first,
      `${SAMPLES_OF_ONE_NOTIFICATION[index + 1]} describes the same notification as ${SAMPLES_OF_ONE_NOTIFICATION[0]}`
    )
  }

  const payloadExample = readJson(resolve(PAYLOAD_SAMPLES, 'gbn-ag-v1-example.json'))
  assert.equal(payloadExample.exchangedDocument.identifier, first, 'the payload example is that notification')

  const deleted = readEventSample(DELETED_EVENT_SAMPLE)
  assert.notEqual(notificationReferenceOf(deleted), first, 'the deleted event is a different notification')
})
