import { ROW_COUNT, type StreamEvent } from './events'

export interface Row extends StreamEvent {
  label: string
}

export const labelFor = (id: number) => `row-${String(id).padStart(4, '0')}`

/** rows[i].id === i, which both strategies rely on. */
export function initialRows(count = ROW_COUNT): Row[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    seq: -1,
    value: 100,
    delta: 0,
    sentAt: 0,
    label: labelFor(id),
  }))
}

export function rowFromEvent(event: StreamEvent): Row {
  return { ...event, label: labelFor(event.id) }
}
