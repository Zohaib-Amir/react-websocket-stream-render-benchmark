import { describe, expect, it } from 'vitest'
import { percentile, spread, summarize, toMarkdown } from '../bench/stats'
import { createEventGenerator, mulberry32, type RowSource, type StreamEvent } from '../src/events'
import { initialRows } from '../src/rows'
import { createBatchedStore } from '../src/strategies/batched'
import { applyEvent } from '../src/strategies/naive'

function generate(seed: number, count: number): StreamEvent[] {
  const next = createEventGenerator(seed)
  return Array.from({ length: count }, (_, i) => next(i))
}

/** Feeds events through the batched store, running a frame after a random number of events. */
function runBatched(events: StreamEvent[], frameSeed: number) {
  let emit: (event: StreamEvent) => void = () => {}
  const source: RowSource = { subscribe: (listener) => ((emit = listener), () => {}) }
  let flush: (() => void) | undefined
  const store = createBatchedStore(source, (f) => (flush = f))
  store.subscribe(() => {})
  const random = mulberry32(frameSeed)
  for (const event of events) {
    emit(event)
    if (random() < 0.02) flush?.()
  }
  flush?.()
  return store.getSnapshot()
}

describe('both strategies', () => {
  it('generate the same events for the same seed, and different events for another seed', () => {
    expect(generate(42, 1000)).toEqual(generate(42, 1000))
    expect(generate(42, 1000)).not.toEqual(generate(43, 1000))
  })

  it('reach the same final table for the same seed and event count', () => {
    const events = generate(42, 20_000)
    const naive = events.reduce(applyEvent, initialRows())
    const batched = runBatched(events, 7)

    expect(batched).toEqual(naive)
    expect(naive).not.toEqual(initialRows())
    expect(naive.filter((row) => row.seq >= 0).length).toBeGreaterThan(1000)
  })

  it('reach the same final table when stale events are replayed into the stream', () => {
    const events = generate(7, 10_000)
    const withReplays = events.flatMap((e, i) => (i > 50 && i % 10 === 0 ? [e, events[i - 50]] : [e]))
    const expected = events.reduce(applyEvent, initialRows())

    expect(withReplays.reduce(applyEvent, initialRows())).toEqual(expected)
    expect(runBatched(withReplays, 3)).toEqual(expected)
  })
})

describe('bench stats', () => {
  it('uses nearest-rank percentiles', () => {
    expect(percentile([5, 1, 4, 2, 3], 0.5)).toBe(3)
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95)).toBe(10)
    expect(percentile([], 0.5)).toBeNaN()
  })

  it('counts key presses without an Event Timing entry as below 16 ms', () => {
    const sample = { longTaskMs: 0, frameIntervals: [16.7], lags: [3], commits: 1 }
    expect(summarize('naive', 500, 10, { ...sample, keyDurations: [40, 24] })).toMatchObject({ keyP50Ms: 0 })
    expect(summarize('naive', 500, 4, { ...sample, keyDurations: [40, 24, 32] })).toMatchObject({ keyP50Ms: 24 })
  })

  it('reports the median over runs with the min-max range when runs differ', () => {
    expect(spread([3311, 0, 2942])).toBe('2942 (0-3311)')
    expect(spread([16.8, 16.8, 16.8])).toBe('16.8')
    expect(spread([0, 24, 8], (ms) => (ms >= 16 ? String(ms) : '<16'))).toBe('<16 (<16-24)')
  })

  it('writes one table row per strategy and rate across runs', () => {
    const sample = { longTaskMs: 0, frameIntervals: [16.7], keyDurations: [], lags: [3], commits: 600 }
    const runs = [1, 2, 3].flatMap((run) => [
      summarize('naive', 500, 4, { ...sample, commits: 1000 * run }),
      summarize('batched', 500, 4, { ...sample, lags: [10 + run] }),
    ])
    const rows = toMarkdown(runs).split('\n').slice(2)
    expect(rows).toEqual([
      'naive | 500 | 0 | 16.7 | <16 | 3 | 2000 (1000-3000)',
      'batched | 500 | 0 | 16.7 | <16 | 12 (11-13) | 600',
    ])
  })
})
