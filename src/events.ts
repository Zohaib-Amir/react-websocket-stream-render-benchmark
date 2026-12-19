// Simulated update events. Every value comes from a seeded PRNG; none of it is real data.

export const ROW_COUNT = 2000

export interface StreamEvent {
  id: number
  /** Increases by one per event across the whole stream. */
  seq: number
  value: number
  delta: number
  /** Server wall-clock time (Date.now()) when the event was sent. */
  sentAt: number
}

export interface RowSource {
  subscribe(listener: (event: StreamEvent) => void): () => void
}

/** mulberry32: a small deterministic 32-bit PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Same seed, same sequence of events. Low ids are picked more often than high ids. */
export function createEventGenerator(seed: number, rowCount = ROW_COUNT) {
  const random = mulberry32(seed)
  const values = new Array<number>(rowCount).fill(100)
  let seq = 0
  return (sentAt: number): StreamEvent => {
    const id = Math.floor(random() ** 2 * rowCount)
    const delta = Math.round((random() - 0.5) * 200) / 100
    values[id] = Math.round((values[id] + delta) * 100) / 100
    return { id, seq: seq++, value: values[id], delta, sentAt }
  }
}
