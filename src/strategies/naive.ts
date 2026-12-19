import { useEffect, useState } from 'react'
import type { RowSource, StreamEvent } from '../events'
import { initialRows, rowFromEvent, type Row } from '../rows'

/** Applies one event by copying the whole row array. Stale seqs are ignored. */
export function applyEvent(rows: Row[], event: StreamEvent): Row[] {
  return rows.map((row) => (row.id === event.id && event.seq > row.seq ? rowFromEvent(event) : row))
}

/** One setState call per WebSocket message. */
export function useNaiveRows(source: RowSource): Row[] {
  const [rows, setRows] = useState(initialRows)
  useEffect(() => source.subscribe((event) => setRows((prev) => applyEvent(prev, event))), [source])
  return rows
}
