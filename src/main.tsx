import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ROW_COUNT, type RowSource } from './events'
import { requestTrackedFrame } from './metrics'
import type { Row } from './rows'
import { useBatchedRows } from './strategies/batched'
import { useNaiveRows } from './strategies/naive'
import { connectStream } from './stream'
import { Table } from './Table'

const params = new URLSearchParams(location.search)
const strategy = params.get('strategy') === 'naive' ? 'naive' : 'batched'
const rate = Number(params.get('rate') ?? 2000)
const seed = Number(params.get('seed') ?? 42)
const source = connectStream(`ws://${location.host}/stream?rate=${rate}&seed=${seed}`)

// Picked once per page load, so the hook order never changes.
const useRows: (source: RowSource) => Row[] =
  strategy === 'naive' ? useNaiveRows : (s) => useBatchedRows(s, requestTrackedFrame)

const link = (s: string, r: number) => `?strategy=${s}&rate=${r}&seed=${seed}`

function App() {
  const rows = useRows(source)
  const [filter, setFilter] = useState('')
  return (
    <main>
      <h1>WebSocket stream render benchmark</h1>
      <p className="note">
        Simulated data: {ROW_COUNT} rows, {rate} events/s from a seeded PRNG (seed {seed}). Strategy: <b>{strategy}</b>.
      </p>
      <nav>
        {['naive', 'batched'].flatMap((s) =>
          [500, 2000, 10000].map((r) => (
            <a key={s + r} href={link(s, r)}>
              {s} {r}/s
            </a>
          )),
        )}
      </nav>
      <input id="filter" placeholder="Filter by label, e.g. 12" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <Table rows={rows} filter={filter} />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
