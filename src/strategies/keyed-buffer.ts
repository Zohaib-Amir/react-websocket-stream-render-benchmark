/**
 * Holds the newest event per id until drained. An event whose seq is at or below the
 * newest seq already accepted for its id is stale and dropped, even across drains.
 */
export class KeyedBuffer<T extends { id: number; seq: number }> {
  private pending = new Map<number, T>()
  private newestSeq = new Map<number, number>()

  /** Returns false when the event was dropped as stale. */
  push(event: T): boolean {
    const newest = this.newestSeq.get(event.id)
    if (newest !== undefined && event.seq <= newest) return false
    this.newestSeq.set(event.id, event.seq)
    this.pending.set(event.id, event)
    return true
  }

  drain(): T[] {
    const events = [...this.pending.values()]
    this.pending.clear()
    return events
  }

  get size(): number {
    return this.pending.size
  }
}
