# JSON-LD Mapping Notes (EU UNVTD Profiles)

This note explains why `schemas/contexts/defra-unvtd-core-v1.context.jsonld` exists and how it should evolve.

## Current approach

- Base context: `https://vocabulary.uncefact.org/unece-context-D23B.jsonld`, inherited as the first entry of the core context's `@context` array.
- A local extension layered on it, `@protected` and `@version` 1.1, declaring the `defraUnvtdProfile` prefix and three kinds of term:
  - **Defra profile aliases**, for keys the D23B context does not declare: `exchangedDocument`, `specifiedConsignment` and `notificationStatusCode`, each mapped into the `defraUnvtdProfile` namespace.
  - **Bridges from a BSP-qualified name to its canonical UN/CEFACT IRI**, for keys D23B publishes under a different spelling — for example `mainCarriageLogisticsTransportMovement` to `unece:mainCarriageTransportMovement`, and `urlId` to `unece:uRLId`. These mint nothing; they name the property the vocabulary already publishes.
  - **Class aliases**, `LogisticsTransportMovement` and `LogisticsSeal`, which bridge the two core `$defs` of the same names to `unece:TransportMovement` and `unece:Seal`.

`defra-unvtd-gbn-ag-v1.context.jsonld` layers the GBN-AG-only terms on top, and `defra-unvtd-docom-followup-v1.context.jsonld` the DOCOM Part III terms. Every minted `defraUnvtdProfile` term has an `rdf:Property` entry in `defra-unvtd-profile-vocabulary.jsonld`, which `npm run validate-coherence` requires.

## Why this extension exists

The D23B JSON-LD context defines many UNECE terms and classes, including `ExchangedDocument` and `Consignment` (PascalCase class/type aliases), but does not currently declare the BSP-style root property keys `exchangedDocument` and `specifiedConsignment` (camelCase).

To avoid minting unofficial `unece:` terms while keeping the TRACES-oriented payload shape stable, those keys are mapped in a Defra profile namespace. Every other key goes to the canonical IRI the vocabulary does publish, so a term is minted only where nothing exists to bind it to.

## Important distinction

- `Consignment` is a class/type alias.
- `specifiedConsignment` is a property key used at document/root assembly level.

These are different roles (type vs edge/property), so one does not replace the other.

## Alignment goals

- Keep payloads transform-friendly for TRACES round-tripping.
- Keep value typing aligned with UNECE D23B context (`xsd:string`, `@vocab`, `@id` semantics).
- Keep local aliases minimal and explicit.

## Future cleanup rule

If UNECE publishes official D23B mappings for `exchangedDocument` and `specifiedConsignment`, remove the two Defra aliases from `defra-unvtd-core-v1.context.jsonld` and use the official context directly. The same rule applies to any other minted term the vocabulary catches up with.
