import { useMemo, useSyncExternalStore } from 'react'
import type { RowSource, StreamEvent } from '../events'
import { initialRows, rowFromEvent, type Row } from '../rows'
import { KeyedBuffer } from './keyed-buffer'

export type RequestFrame = (flush: () => void) => unknown

/** Copies the row array once and writes every coalesced event into it. */
export function applyBatch(rows: Row[], events: StreamEvent[]): Row[] {
  const next = rows.slice()
  for (const event of events) next[event.id] = rowFromEvent(event)
  return next
}

/**
 * External store: events go into a keyed buffer (latest per id wins, stale seqs dropped)
 * and are applied at most once per frame, followed by one notification to subscribers.
 */
export function createBatchedStore(source: RowSource, requestFrame: RequestFrame = requestAnimationFrame) {
  let rows = initialRows()
  let scheduled = false
  let unsubscribe: (() => void) | undefined
  const buffer = new KeyedBuffer<StreamEvent>()
  const listeners = new Set<() => void>()

  const flush = () => {
    scheduled = false
    const events = buffer.drain()
    if (events.length === 0) return
    rows = applyBatch(rows, events)
    for (const listener of listeners) listener()
  }

  const onEvent = (event: StreamEvent) => {
    if (buffer.push(event) && !scheduled) {
      scheduled = true
      requestFrame(flush)
    }
  }

  return {
    getSnapshot: () => rows,
    subscribe(listener: () => void) {
      listeners.add(listener)
      unsubscribe ??= source.subscribe(onEvent)
      return () => {
        listeners.delete(listener)
        if (listeners.size > 0) return
        unsubscribe?.()
        unsubscribe = undefined
      }
    },
  }
}

/** Re-renders at most once per frame, however many messages arrived in between. */
export function useBatchedRows(source: RowSource, requestFrame?: RequestFrame): Row[] {
  const store = useMemo(() => createBatchedStore(source, requestFrame), [source, requestFrame])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
