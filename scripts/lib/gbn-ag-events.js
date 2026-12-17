export const NOTIFICATION_EVENTS = [
  'created',
  'edited',
  'submitted',
  'amendment-requested',
  'amendment-cancelled',
  'submission-amended',
  'submission-deleted',
  'deleted'
]

export const eventSchemaFilename = (event) => `gbn-ag-event-notification-${event}-v1.schema.json`

export const eventSampleFilename = (event) => `gbn-ag-event-notification-${event}-v1.json`
