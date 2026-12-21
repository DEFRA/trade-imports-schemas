# Schemas Overview

This directory contains versioned schema and context artefacts for trade-import payloads.

## Design principle

The active design is **UNVTD + UN/CEFACT vocabulary-first**:

- JSON Schema defines structure/validation.
- JSON-LD context defines semantic mapping to UN/CEFACT vocabulary IRIs.
- Payloads align to D23B vocabulary typing (`xsd:string`, `@vocab`, `@id`) where applicable.
- We do not treat nested SPSCertificate inheritance as the primary modelling approach.

More information about the Import Notification and Event Envelope schemas can be found in [profiles/imports/README.md](profiles/imports/README.md)

## Directory map

```text
schemas/
  core/
    defra-unvtd-canonical-core-v1.schema.json

  contexts/
    defra-unvtd-core-v1.context.jsonld
    defra-unvtd-docom-followup-v1.context.jsonld         # DOCOM Part III terms, layered on core
    defra-unvtd-gbn-ag-v1.context.jsonld                 # GBN-AG-only terms, layered on core
    defra-unvtd-profile-vocabulary.jsonld                # rdf:Property entries documenting every minted Defra term

  profiles/
    imports/
      international/
        defra-unvtd-profile-ched-v1.schema.json
        events/
          ched-event-certificate-updated-v1.schema.json
      eu/
        defra-unvtd-profile-intra-v1.schema.json
        defra-unvtd-profile-docom-v1.schema.json
        defra-unvtd-profile-docom-followup-v1.schema.json  # FollowUpRecord shape + standalone follow-up payload
        events/
          intra-event-certificate-updated-v1.schema.json
          docom-event-certificate-updated-v1.schema.json
          docom-event-followup-updated-v1.schema.json
      gb/
        gbn-ag-v1.schema.json
        events/                                          # GBN-AG Notification* catalogue
        pims/
          gbn-ag-pims-v0.1.0.schema.json
          gbn-ag-pims-v0.2.0.schema.json                  # adds the fields dropped between the GBN-AG event and v0.1.0, the CPH number and per-animal permanent address
          gbn-ag-pims-v0.2.0-changes.md                   # field-by-field v0.1.0 -> v0.2.0 diff + open questions
          gbn-ag-pims-v0.3.0.schema.json                  # adds issuer, regionOfOriginCode, a urlId on every accompanying document, and a published list named by urlId for each coded clause and animal identifier
          gbn-ag-pims-v0.3.0-changes.md                   # v0.2.0 -> v0.3.0 diff and the value lists
          gbn-ag-pims-v0.4.0.schema.json                  # v0.3.0 without issuer while the contact address page is out of the journey
          gbn-ag-pims-v0.4.0-changes.md                   # v0.3.0 -> v0.4.0 diff
      events/
        README.md                                        # Certificate vs Notification guidance
      messaging/
        event-envelope-v1.schema.json

  reference-data/
    defra-unvtd-profile-reference-data-core-v1.schema.json
    defra-unvtd-profile-reference-data-ClassificationTreeNodeDetailResponse-v1.schema.json
    defra-unvtd-profile-reference-data-ClassificationTreeResponse-v1.schema.json
    defra-unvtd-profile-reference-data-ClassificationSectionListResponse-v1.schema.json
    defra-unvtd-profile-reference-data-MetadataListResponse-v1.schema.json
    events/
      README.md
      refdata-event-classification-tree-node-updated-v1.schema.json
      refdata-event-classification-tree-updated-v1.schema.json
      refdata-event-classification-section-list-updated-v1.schema.json
      refdata-event-metadata-list-updated-v1.schema.json
```

## Core + context + profile layering

Typical certificate layering:

1. `core/defra-unvtd-canonical-core-v1.schema.json`  
   Common UNVTD-aligned building blocks and certificate payload shape.
2. `contexts/defra-unvtd-core-v1.context.jsonld`  
   JSON-LD mapping layer (official D23B context + minimal Defra aliases where required).
3. Profile schema under `profiles/imports/...`  
   Type-specific constraints (for example CHED/INTRA/DOCOM document type constraints).

## BSP-qualified names and the JSON-LD bridge

The schemas use BSP-master-style names (`LogisticsTransportMovement`, `mainCarriageLogisticsTransportMovement`, `entryCustomsOfficeSpecifiedLogisticsLocation`) on the wire because TRACES SPS Certificate XML carries the same `Logistics_` BIE qualifier. Keeping the BSP shape avoids per-property name translation at the gateway.

The canonical UN/CEFACT D23B vocabulary publishes the shorter forms at `https://vocabulary.uncefact.org/` (`TransportMovement`, `mainCarriageTransportMovement`, `entryCustomsOfficeSpecifiedLocation`). To keep both layers usable, `contexts/defra-unvtd-core-v1.context.jsonld` carries an `@id` binding for each BSP-qualified term to its canonical IRI. A consumer walking the context dereferences cleanly against the published vocabulary; the JSON payload on the wire matches TRACES.

When adding a new property or class to a core or profile schema, check the canonical D23B context (`build/vendor/uncefact/unece-context-D23B.jsonld`) for the equivalent IRI. If the BSP-qualified form is absent there, add a binding in the core context entry mapping it to the canonical short form. Some terms (e.g. `LogisticsLocation`, `occurrenceLogisticsLocation`) are canonical with the `Logistics` qualifier and need no bridge.

A name UN/CEFACT models as an attribute of a data type rather than as a property has no IRI to bridge to, and none is minted for it. `unitCode` is the one such name in these schemas: `{ "content": 5, "unitCode": "H87" }` is one measurement, not two facts. `scripts/check-coherence.js` exempts it by name.

### Where the context is named, and where it is not

A profile names its context in the `x-context` keyword: the profile schema declares which context file governs payloads validated against it. `gbn-ag-contract-facts.test.js` asserts the file it names exists, and `scripts/build-data-dictionary.js` follows it to resolve each key's IRI.

`x-context` is a statement about the contract, not an instruction to put a context on the wire. The three GBN-AG payload examples carry a top-level `@context` because a payload example is a standalone document a reader may expand on its own. **The event samples deliberately carry no `data["@context"]`, because the published event does not carry one.** A context travelling with every message only earns its place if something expands live events as JSON-LD, and nothing in the system does — the one in-stack consumer of the event binds the payload to a record and would have to be told to ignore the key.

So a consumer reading an event resolves its keys through the context the profile names, fetched once, rather than through a context repeated in every message. If a consumer that expands events arrives later, the context becomes one more component on the published payload and a rule in `validate-samples.js` requiring it — neither of which is undone by leaving it out now.

## MDM-sourced value spaces

A coded value usually carries a sibling `urlId` naming the list it is drawn from. A value Defra MDM serves is the exception: it names MDM in the schema description, no file under `codelists/` holds its codes, and no `urlId` qualifies it — a `urlId` sent beside one is not part of the contract, and a consumer must ignore it rather than resolve it.

MDM is Defra's internal master-data system, reached through `trade-imports-reference-data`. Its `/commodities` endpoint is a paged search rather than an enumerable register, nothing publishes its registers for a consumer to fetch, and those registers are large and owned elsewhere. A URL pinned at it would not dereference, and a file copying its codes in would be a snapshot that goes stale — the same reason `UNCL3227` `functionTypeCode` is held as an open string rather than an enum.

Three value spaces take this rule: the country subdivision code on `subordinateTradeCountrySubDivision.identifier`, the `CN` commodity code on `applicableClassification[].classCode.value`, and the commodity-form `typeCode` on a GBN-AG trade line.

The subdivision code is the one of the three a GBN-AG payload still carries a `urlId` beside, naming `https://refdata.tbc.defra.gov.uk/country_subdivisions` — a path that serves no list. That `urlId` is outside the contract above: a consumer must ignore it, and the samples here show the subdivision without it.

## Placeholder hosts

Three hosts in these schemas, contexts and codelists do not resolve yet, and are placeholders for services that are not live:

- `https://refdata.tbc.defra.gov.uk/...` — the Defra reference-data service.
- `https://codelists.tbc.defra.gov.uk/...` — the Defra codelist service.
- `https://defra.gov.uk/trade/unvtd/profile#` — the `defraUnvtdProfile` namespace every minted Defra term expands under. Its terms are documented in `contexts/defra-unvtd-profile-vocabulary.jsonld` rather than published at the namespace.

The two Defra hosts are both permanent: a scheme URL under one of them stays under it, and neither is a step towards serving everything from a single host. The host-rename action in `profiles/imports/gb/pims-data-mapping.md` is about bringing the CHED, INTRA and reference-data profiles' Defra scheme URLs onto these hosts, not about merging the two.

What is settled under those two hosts is the URL of a list that has a file, and nothing else:

- **Fixed.** The six URLs a file under `codelists/` declares as its own `$id`: `gbn-ag-purposes`, `gbn-ag-internal-market-purposes`, `gbn-ag-goods-certified-as`, `gbn-ag-notification-status` and `gbn-ag-document-types` on `refdata.tbc.defra.gov.uk`, and `animal_identifier_types` on `codelists.tbc.defra.gov.uk`. The file is the working list until the service is live, and the URL does not change when it goes live.
- **Provisional.** Every other Defra scheme URL: `cph_number`, `bcp_reference`, `uk_transporter_authorisation`, `vessel_name`, `road_vehicle_registration`, `regulatory_procedure_type` and `species_class`. No file declares any of them, and both the host and the path segment wait on the reference-data service's own publication — as `profiles/imports/gb/pims-data-mapping.md` records for `uk_transporter_authorisation`. Treat one of these as a label for the scheme, not as an identifier that will survive.

Every other absolute URL in these schemas, contexts, codelists and samples resolves: the UN/CEFACT vocabulary and D23B context at `vocabulary.uncefact.org`, the UN/CEFACT LOCODE and UNTDID registers at `service.unece.org` (a `urlId` in the GBN-AG samples pins the LOCODE register), the JSON Schema meta-schemas, the TRACES codelists at `traces-codelists.ec.europa.eu`, and this repository's own raw URLs at a release tag. The UN/CEFACT BuyShipPay meta-library at `raw.githubusercontent.com/uncefact` resolves too, and is named by the validator scripts rather than by any artefact.

One value in the samples resolves nowhere and is not a placeholder for a service: the source certificate's `uri` in the INTRA and CHED samples is `http://DESKTOP-19:7001/tracesnt/certificate/...`, a TRACES test machine carried over with the sample data. The GBN-AG samples carry no such value.

## Samples

Primary sample locations:

- `samples/imports/international/ched/json/unvtd-ched.json`
- `samples/imports/eu/intra/json/unvtd-intra.json`
- `samples/imports/eu/docom/json/DOCOM.ES.2026.0000001.json` (certificate; optional inline `followUp`) and `-followup.json` (standalone Part III payload)
- `samples/imports/gb/gbn-ag/json/gbn-ag-v1-example.json`
- `samples/reference-data/node-detail/json/unvtd-reference-data-node-detail.json`
- `samples/reference-data/node-detail/json/events/refdata-event-classification-tree-node-updated-v1.json`
- `samples/reference-data/tree/json/events/refdata-event-classification-tree-updated-v1.json`
- `samples/reference-data/sections/json/events/refdata-event-classification-section-list-updated-v1.json`
- `samples/reference-data/metadata/json/events/refdata-event-metadata-list-updated-v1.json`

## Releases and the tag a sample names

A release is one immutable git tag over the whole repository, named after the contract whose `version` changed: `release-<contract>-YYYYMMDD-NN`, for example `release-gbn-ag-20261111-01`. Each contract has its own tag — the GBN-AG profile with its event schemas and context is `gbn-ag`, the shared envelope is `envelope`, and each PIMS schema is its own.

Three rules follow, and `npm run validate-samples` enforces the first two over the GBN-AG samples:

- A GBN-AG sample's `metadata.schemaUri` is the `raw.githubusercontent.com` URL, at a release tag, of the schema its `$schema` names. A `github.com/.../blob` URL and a branch ref such as `main` are both refused.
- A GBN-AG sample's `metadata.schemaVersion` is the `version` keyword the schema it names declares. The profile declares that version and each of its event schemas repeats it.
- A fully qualified URL from a GBN-AG artefact to a file in this repository is a raw URL at a release tag, never at a branch. The payload examples' own `@context` is one. The GBN-AG PIMS samples and the CHED, DOCOM and INTRA event samples still name `github.com/.../blob/main`; each takes this rule at its own contract's release.

A sample names its tag before that tag exists: the tag can only be created once the commit carrying these samples is on `main`. Nothing fetches the URL — `scripts/lib/context-chain.js` resolves a raw URL for this repository against the working tree — so a forward reference is checkable offline and becomes true the moment the tag is pushed.

## Migration note

During migration to versioned filenames/paths, transitional internal `$id` and `$ref` values may still be present. Use file locations in this README as the source of truth for where artefacts live now.
