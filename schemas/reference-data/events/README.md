# Reference-data events

ADR-EUDP-002 envelope events for **TRACES reference-data** snapshots aimed at MDM (Semarchy) and other ASB subscribers.

These are observe-and-republish events, not a UK lifecycle catalogue. TRACES owns the lists and trees; Defra systems map to the Defra UNVTD shapes and publish them inside the shared envelope.

## Catalogue (v1)

| Schema | Profile `data` | `aggregateType` | `subType` | `eventType` |
|--------|----------------|-----------------|-----------|-------------|
| [`refdata-event-classification-tree-node-updated-v1.schema.json`](refdata-event-classification-tree-node-updated-v1.schema.json) | `ClassificationTreeNodeDetailResponse` | `ClassificationTreeNode` | ClassificationTreeId (`cheda`, `chedpp`, `intra_trade`, …) | `uk.gov.defra.trade.imports.traces.ClassificationTreeNodeUpdated` |
| [`refdata-event-classification-tree-updated-v1.schema.json`](refdata-event-classification-tree-updated-v1.schema.json) | `ClassificationTreeResponse` | `ClassificationTree` | ClassificationTreeId | `uk.gov.defra.trade.imports.traces.ClassificationTreeUpdated` |
| [`refdata-event-classification-section-list-updated-v1.schema.json`](refdata-event-classification-section-list-updated-v1.schema.json) | `ClassificationSectionListResponse` | `ClassificationSectionList` | Service (`ChedReferenceDataServiceV01`, `ReferenceDataServiceV1`, …) | `uk.gov.defra.trade.imports.traces.ClassificationSectionListUpdated` |
| [`refdata-event-metadata-list-updated-v1.schema.json`](refdata-event-metadata-list-updated-v1.schema.json) | `MetadataListResponse` | `MetadataList` | MetadataType (`PACKAGE_TYPE`, `ACCOMPANYING_DOCUMENT_TYPE`, …) | `uk.gov.defra.trade.imports.traces.MetadataListUpdated` |

### `aggregateId` forms

| Aggregate | Form |
|-----------|------|
| ClassificationTreeNode | `Imports.ClassificationTreeNode.${treeId}.${nodeId}` |
| ClassificationTree | `Imports.ClassificationTree.${treeId}` |
| ClassificationSectionList | `Imports.ClassificationSectionList.${service}` |
| MetadataList | `Imports.MetadataList.${metadataType}` |

Every event schema extends `schemas/profiles/imports/messaging/event-envelope-v1.schema.json`.

`subType` is an inline enum on each reference-data event, listing the same values as the payload field it is copied from (`data.treeId`, `data.service`, or `data.metadataType`). This follows the inline enum used for CHED `subType`.

`ClassificationTreeNodeUpdated` is the live delta path on `trade-gateway-publisher` ([ADR-EUDP-012](https://github.com/DEFRA/trade-imports-documentation/blob/main/docs/systems/EUDP/Architecture%20and%20Development/ADR/ADR-EUDP-012-traces-reference-data-retrieval.md)). The tree, section-list and metadata-list events cover the same REST response shapes for bootstrap, rebuild and scheduled sync of non-node datasets.

## Samples

- `samples/reference-data/node-detail/json/events/refdata-event-classification-tree-node-updated-v1.json`
- `samples/reference-data/tree/json/events/refdata-event-classification-tree-updated-v1.json`
- `samples/reference-data/sections/json/events/refdata-event-classification-section-list-updated-v1.json`
- `samples/reference-data/metadata/json/events/refdata-event-metadata-list-updated-v1.json`

## Align with

- [ADR-EUDP-002](https://github.com/DEFRA/trade-imports-documentation/blob/main/docs/systems/EUDP/Architecture%20and%20Development/ADR/ADR-EUDP-002-outbox-event-specification.md)
- [ADR-EUDP-012](https://github.com/DEFRA/trade-imports-documentation/blob/main/docs/systems/EUDP/Architecture%20and%20Development/ADR/ADR-EUDP-012-traces-reference-data-retrieval.md)
- Certificate event pattern under `schemas/profiles/imports/events/`
