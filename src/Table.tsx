import { memo, useLayoutEffect, useRef, useState } from 'react'
import { recordCommit } from './metrics'
import type { Row } from './rows'

const ROW_HEIGHT = 24
const VIEW_HEIGHT = 480
const OVERSCAN = 4

const TableRow = memo(function TableRow({ row, top }: { row: Row; top: number }) {
  return (
    <div className="row" style={{ top }}>
      <span>{row.label}</span>
      <span>{row.value.toFixed(2)}</span>
      <span className={row.delta < 0 ? 'down' : 'up'}>{row.delta.toFixed(2)}</span>
      <span>{row.seq}</span>
    </div>
  )
})

/** Windowed table shared by both strategies: only rows near the viewport are rendered. */
export function Table({ rows, filter }: { rows: Row[]; filter: string }) {
  const [scrollTop, setScrollTop] = useState(0)
  const matching = filter ? rows.filter((row) => row.label.includes(filter)) : rows
  const top = Math.floor(scrollTop / ROW_HEIGHT)
  const bottom = Math.min(matching.length, Math.ceil((scrollTop + VIEW_HEIGHT) / ROW_HEIGHT))
  const first = Math.max(0, top - OVERSCAN)
  const rendered = matching.slice(first, Math.min(matching.length, bottom + OVERSCAN))
  useLagProbe(matching.slice(top, bottom))

  return (
    <>
      <div className="row head">
        <span>Row</span>
        <span>Value</span>
        <span>Delta</span>
        <span>Seq</span>
      </div>
      <div className="viewport" style={{ height: VIEW_HEIGHT }} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
        <div style={{ height: matching.length * ROW_HEIGHT }}>
          {rendered.map((row, i) => (
            <TableRow key={row.id} row={row} top={(first + i) * ROW_HEIGHT} />
          ))}
        </div>
      </div>
    </>
  )
}

/** After each commit, reports send times of values that changed in rows that were already on screen. */
function useLagProbe(onScreen: Row[]) {
  const shown = useRef(new Map<number, number>())
  useLayoutEffect(() => {
    const sentTimes: number[] = []
    const next = new Map<number, number>()
    for (const row of onScreen) {
      const seq = shown.current.get(row.id)
      if (seq !== undefined && seq !== row.seq) sentTimes.push(row.sentAt)
      next.set(row.id, row.seq)
    }
    shown.current = next
    recordCommit(sentTimes)
  })
}
