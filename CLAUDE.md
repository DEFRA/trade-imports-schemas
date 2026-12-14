# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Node.js artefacts repository — JSON Schema and JSON-LD context files for Defra trade-import payloads. There is no application to build or deploy. The only executables are validation scripts.

## Commands

```bash
npm test                    # node --test over the explicit file list in package.json
npm run validate-schemas    # Compile every *.schema.json with AJV
npm run validate-samples    # Validate every JSON sample against its declared $schema
npm run validate-coherence  # Structure (JSON Schema) vs semantics (JSON-LD) coherence
npm run build-dictionary:gbn-ag   # Regenerate the committed GBN-AG data dictionary
npm run security-audit      # audit-ci over npm audit
```

The pull-request check runs `npm test`, `validate-schemas`, `validate-samples` and `validate-coherence` in that order (`.github/workflows/check-pull-request.yml`), with the security audit as a separate, deliberately non-gating job. There is no lint step and no git hooks.

`npm test` is given an explicit file list, so **a new test file does not run until it is added to the `test` script** in `package.json`.

## Validator mechanics worth knowing

- **Two JSON Schema drafts coexist.** Every schema here declares `2020-12` today; both validators still select per-file from the declared `$schema`, so a draft-07 file would work. New schemas default to 2020-12.
- **External dependencies are vendored on first run.** The scripts fetch `UNECE-BasicComponents.json`, `unece-context-D23B.jsonld` and the UN/CEFACT vocabulary into `build/vendor/uncefact/` and reuse them on subsequent runs. `build/` is gitignored, so a fresh clone (or CI) re-fetches. Network must be available the first time. `scripts/lib/uncefact-vocabulary.js` is the one place the vocabulary's URL is named — two URLs writing one cached path make the content depend on which script ran first.
- **Some assertions skip until the vocabulary is cached.** CI runs `npm test` before any step vendors it, so the coherence and dictionary assertions guarded on `build/vendor/uncefact/uncefact.jsonld` skip on every pull request. Run `npm test` warm locally too.
- **Schemas are registered under multiple aliases.** Each schema is added to AJV under its absolute-from-root path, its path-from-`schemas/`, and its `$id`. This is what lets samples reference schemas by relative path while in-tree `$ref`s use whatever the schema author chose. Don't assume `$id` is the canonical key.
- **Sample `$schema` takes two forms**, resolved in this order: a filesystem-relative path from the sample's directory (the legacy form), or a registered schema identity — typically the bare filename matching the schema's `$id`, which is the preferred form. Every sample must declare it.
- **`@context` check is structural.** When a sample carries `@context`, the validator walks it (including nested local context files, and raw URLs for this repository at any ref) and fails if `https://vocabulary.uncefact.org/unece-context-D23B.jsonld` is not reachable somewhere in the chain.
- **GBN-AG samples carry release identifiers, and the validator checks them.** `metadata.schemaUri` must be the raw URL of the schema the sample's `$schema` names, at a release tag of the form `release-<contract>-YYYYMMDD-NN`; `metadata.schemaVersion` must equal the `version` keyword that schema declares. Both rules live in `releaseIdentifierProblems` in `scripts/validate-samples.js`, and they return one message per problem rather than failing on the first — which matters on the day a release is cut. See `schemas/README.md` for the release rules themselves.

## Design principle (load-bearing)

**UNVTD + UN/CEFACT vocabulary-first.** JSON Schema defines structure; JSON-LD context maps keys to UN/CEFACT D23B vocabulary IRIs. The repo deliberately does **not** use the older SPSCertificate-nested inheritance pattern as the primary design.

When adding to a profile, prefer extending the canonical core schema (`schemas/core/defra-unvtd-canonical-core-v1.schema.json`) and naming properties to match BSP D23B composite names (with the `Type` suffix dropped). Codelist-bearing properties are typed as open strings — **not** enums — so reference-data changes do not force schema releases. The list a value is drawn from is carried in the sibling `urlId`, not in the schema. A value Defra MDM serves is the exception: MDM publishes no dereferenceable list, so the description names MDM and no `urlId` qualifies the value — see "MDM-sourced value spaces" in `schemas/README.md`, which also records where a publisher still sends one a consumer must ignore.

## Schema layering

```
core/      → UNVTD/UN-CEFACT building blocks (the $defs library)
contexts/  → JSON-LD context that maps payload keys to D23B IRIs, plus the Defra term vocabulary
profiles/  → Journey-specific schemas (CHED, INTRA, DOCOM, GBN-AG, envelopes)
reference-data/ → Standalone schemas for MDM response shapes
codelists/ → The value lists a urlId pins, until the Defra reference-data service is live
```

A profile is typically: core building blocks + the local context + type-specific constraints. All four profiles (`gbn-ag-v1`, `defra-unvtd-profile-intra-v1`, `defra-unvtd-profile-ched-v1`, `defra-unvtd-profile-docom-v1`) derive from the core's `CertificatePayload` via `allOf` and add their own narrowings / extensions.

## Versioning

- Filenames carry an explicit version suffix: `*-v1.schema.json`, `*-v1.context.jsonld`.
- Breaking changes mint a new version file (`-v2`) rather than rewriting in place. Old versions stay until consumers migrate.
- A contract's own version is its `version` keyword: the profile declares it and each of its event schemas repeats it.
- Git tags are releases of the repository, one per contract whose `version` changed — `release-<contract>-YYYYMMDD-NN`. They are not the same as the version suffix in a filename.

## Migration in flight — read before chasing `$ref` mismatches

The repo is mid-rename. Some schema files still carry transitional `$id` and `$ref` values pointing at legacy paths, and a bare-filename `$id` means a relative `$ref` cannot address a file in another directory. The validator masks this by registering schemas under multiple aliases. **Use the on-disk file location as the source of truth**; if you see a `$ref` or `$id` that doesn't match, it is a known migration artefact, not necessarily a bug. The `schemas/README.md` "Migration note" section documents this.

## Where to look

- `README.md` — repo entry point, modelling approach, layout.
- `schemas/README.md` — schema directory map, core/context/profile layering, the BSP-to-canonical bridge, the placeholder hosts, the release rules, migration note.
- `schemas/profiles/imports/README.md` — UK Import Notification problem statement, IPAFFS → UN/CEFACT mapping patterns, the three TIG team divergences, journey-specific Defra extensions (CPH, BCP, transporter approvals).
- `schemas/profiles/imports/gb/gbn-ag-state-transitions.md` — the GBN-AG lifecycle, where each concept lives, and which events cross the boundary to TDS.
- `schemas/profiles/imports/gb/gbn-ag-data-dictionary.md` — generated; regenerate with `npm run build-dictionary:gbn-ag` and commit the result.
- `docs/jsonld-mapping-notes.md` — what the local context declares, why, and the cleanup rule when D23B catches up.
