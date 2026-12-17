import { test } from 'node:test'
import assert from 'node:assert/strict'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildContextResolver } from './data-dictionary/context-resolver.js'
import { NOTIFICATION_EVENTS, eventSchemaFilename } from './lib/gbn-ag-events.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const GB = resolve(__dirname, '../schemas/profiles/imports/gb')
const CONTEXTS = resolve(__dirname, '../schemas/contexts')
const CODELISTS = resolve(__dirname, '../schemas/codelists')
const GBN_AG_SAMPLES = resolve(__dirname, '../samples/imports/gb/gbn-ag/json')

const readJson = (path) => JSON.parse(readFileSync(resolve(GB, path), 'utf-8'))

const PROFILE = 'gbn-ag-v1.schema.json'
const CORE = 'defra-unvtd-canonical-core-v1.schema.json'

const EVENT_SCHEMAS = NOTIFICATION_EVENTS.map(eventSchemaFilename)

const EVENTS_DECLARING_THE_IDENTIFIER = ['created', 'edited', 'deleted'].map(eventSchemaFilename)

const readEvent = (name) => readJson(`events/${name}`)

const ownNarrowing = (schema) => schema.allOf.at(-1)

const validatorForDefinition = (definitionName) => {
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: true })
  addFormats(ajv)
  ajv.addSchema(JSON.parse(readFileSync(resolve(__dirname, '../schemas/core', CORE), 'utf-8')), CORE)
  ajv.addSchema(readJson(PROFILE), PROFILE)
  const validate = ajv.getSchema(`${PROFILE}#/$defs/${definitionName}`)
  assert.ok(validate, `the profile declares no $def named ${definitionName}`)
  return validate
}

const propertyPathsNamed = (node, name, path = '') => {
  if (Array.isArray(node)) {
    return node.flatMap((item, index) => propertyPathsNamed(item, name, `${path}[${index}]`))
  }
  if (node === null || typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) => [
    ...(key === name ? [`${path}/${key}`] : []),
    ...propertyPathsNamed(value, name, `${path}/${key}`)
  ])
}

test('the GBN-AG profile forbids exchangedDocument.issuer', () => {
  const schema = readJson(PROFILE)
  assert.equal(ownNarrowing(schema).properties.exchangedDocument.properties.issuer, false)
})

test('the PIMS v0.4.0 schema defines no issuer property anywhere', () => {
  const schema = readJson('pims/gbn-ag-pims-v0.4.0.schema.json')
  assert.deepEqual(propertyPathsNamed(schema, 'issuer'), [])
})

test('the notification reference accepts a six-character Crockford body and rejects a seven-digit body with a check digit', () => {
  const validate = validatorForDefinition('gbnAgNotificationReference')

  assert.equal(validate('GBN-AG-26-7K3F9Q'), true)
  assert.equal(validate('GBN-AG-26-0000001-8'), false, 'a seven-digit body with a check digit must be rejected')
  assert.equal(validate('GBN-AG-26-1481364-X'), false, 'a seven-digit body with a letter check digit must be rejected')
  assert.equal(validate('GBN-AG-26-7K3FIQ'), false, 'the look-alike characters I, L, O and U are not in the alphabet')
})

test('the notification identifier is declared once and referenced by the profile and by every event that declares its own', () => {
  const profile = readJson(PROFILE)
  assert.equal(
    ownNarrowing(profile).properties.exchangedDocument.properties.identifier.$ref,
    '#/$defs/gbnAgNotificationReference'
  )

  for (const name of EVENTS_DECLARING_THE_IDENTIFIER) {
    const eventData = ownNarrowing(readEvent(name)).properties.data
    assert.equal(
      eventData.properties.exchangedDocument.properties.identifier.$ref,
      `${PROFILE}#/$defs/gbnAgNotificationReference`,
      `${name} must reference the profile's notification reference`
    )
  }
})

test('the compound key accepts the whole-key form and rejects a foreign prefix or a sequential trailing segment', () => {
  const validate = validatorForDefinition('gbnAgNotificationAggregateId')

  assert.equal(validate('Imports.Notification.GBN-AG.GBN-AG-26-7K3F9Q'), true)
  assert.equal(
    validate('Exports.Notification.GBN-AG.GBN-AG-26-7K3F9Q'),
    false,
    'the publisher prefix is pinned, so a renamed prefix must be rejected'
  )
  assert.equal(
    validate('Imports.Notification.GBN-AG.GBN-AG-26-0000001'),
    false,
    'a seven-digit sequential trailing segment must be rejected'
  )
  assert.equal(validate('GBN-AG-26-7K3F9Q'), false, 'the bare reference is not a compound key')
})

test('every GBN-AG event schema constrains its compound key to the shared whole-key definition', () => {
  for (const name of EVENT_SCHEMAS) {
    assert.equal(
      ownNarrowing(readEvent(name)).properties.aggregateId.$ref,
      `${PROFILE}#/$defs/gbnAgNotificationAggregateId`,
      `${name} must reference the profile's compound-key definition`
    )
  }
})

test("a leg's transport document is accepted without a typeCode and refused without the document-type codelist pin", () => {
  const validate = validatorForDefinition('transportReferencedDocument')
  const documentTypes = 'https://refdata.tbc.defra.gov.uk/gbn-ag-document-types'

  assert.equal(validate({ typeCode: '730', urlId: documentTypes, identifier: 'CMR-2026-884721' }), true)
  assert.equal(
    validate({ urlId: documentTypes, identifier: 'CMR-2026-884721' }),
    true,
    'typeCode follows the means of transport, so a document reference answered before it carries no typeCode'
  )
  assert.equal(
    validate({ typeCode: '730', identifier: 'CMR-2026-884721' }),
    false,
    'the codelist the typeCode is drawn from is always named'
  )
  assert.equal(
    validate({ typeCode: '730', urlId: 'https://traces-codelists.ec.europa.eu/ched_document_type', identifier: 'CMR-2026-884721' }),
    false,
    'only the GBN-AG document-type codelist is named'
  )
})

test('the profile declares a semver contract version and every GBN-AG event schema repeats it', () => {
  const declared = readJson(PROFILE).version
  assert.match(declared, /^\d+\.\d+\.\d+$/)

  for (const name of EVENT_SCHEMAS) {
    assert.equal(readEvent(name).version, declared, `${name} must declare the profile's contract version`)
  }
})

test('the profile names a context file that exists, resolved relative to the profile', () => {
  const declared = readJson(PROFILE)['x-context']
  assert.ok(declared, 'the profile declares no x-context annotation')
  assert.ok(
    existsSync(resolve(GB, declared)),
    `x-context "${declared}" names no file relative to the profile`
  )
})

test('every GBN-AG sample key the Defra contexts bind resolves to its UN/CEFACT IRI', () => {
  // No vendored D23B layer: these are the Defra contexts' own bindings.
  const { resolve: resolveTerm } = buildContextResolver({
    profileContextPath: resolve(CONTEXTS, 'defra-unvtd-gbn-ag-v1.context.jsonld')
  })

  const bindings = {
    applicableCrossBorderRegulatoryProcedure: 'unece:applicableRegulatoryProcedure',
    code: 'unece:countryId',
    emailURIUniversalCommunication: 'unece:emailURICommunication',
    filename: 'unece:fileName',
    includedTradeLineItem: 'unece:includedSupplyChainTradeLineItem',
    mimeCode: 'unece:mIMECode',
    modeCode: 'unece:transportModeCode',
    physicalReferencedLogisticsPackage: 'unece:physicalPackage',
    subjectCode: 'unece:noteSubjectCode',
    subordinateTradeCountrySubDivision: 'unece:subordinateCountrySubDivision',
    telephoneUniversalCommunication: 'unece:telephoneCommunication',
    transitTradeCountry: 'unece:transitCountry',
    transportContractRelatedReferencedDocument: 'unece:transportContractRelatedDocument',
    uri: 'unece:uRIId',
    urlId: 'unece:uRLId'
  }

  for (const [name, expected] of Object.entries(bindings)) {
    const binding = resolveTerm(name)
    assert.ok(binding, `sample key "${name}" resolves to no IRI in the Defra contexts`)
    assert.equal(binding.rawId, expected, `sample key "${name}" is bound to the wrong IRI`)
  }
})

test('the contract names every codelist at the URL that codelist declares as its $id', () => {
  const codelists = readdirSync(CODELISTS).filter((name) => name.endsWith('.json'))
  assert.ok(codelists.length > 0, 'no codelist files were found')

  const readAll = (directory) =>
    readdirSync(directory, { recursive: true })
      .filter((name) => String(name).endsWith('.json'))
      .map((name) => readFileSync(resolve(directory, String(name)), 'utf-8'))
      .join('')

  // A list is pinned per value on a sibling urlId, or named in prose where a const fixes the value space.
  const contract = readAll(GBN_AG_SAMPLES) + readAll(GB)

  for (const name of codelists) {
    const { $id } = JSON.parse(readFileSync(resolve(CODELISTS, name), 'utf-8'))
    assert.ok($id, `${name} declares no $id`)
    assert.ok(
      contract.includes($id),
      `no GBN-AG sample or schema names ${name} at the URL it declares as its $id, ${$id}`
    )
  }
})
