import { describe, expect, it, vi } from 'vitest'
import type { RowSource, StreamEvent } from '../src/events'
import { createBatchedStore } from '../src/strategies/batched'
import { KeyedBuffer } from '../src/strategies/keyed-buffer'

const event = (id: number, seq: number, value = seq): StreamEvent => ({ id, seq, value, delta: 0, sentAt: seq })

function fakeSource() {
  let emit: (event: StreamEvent) => void = () => {}
  const source: RowSource = {
    subscribe(listener) {
      emit = listener
      return () => (emit = () => {})
    },
  }
  return { source, emit: (e: StreamEvent) => emit(e) }
}

/** Frames run only when the test calls runFrame(). */
function manualFrames() {
  const queued: (() => void)[] = []
  return {
    requestFrame: (flush: () => void) => queued.push(flush),
    queued,
    runFrame: () => queued.splice(0).forEach((flush) => flush()),
  }
}

describe('KeyedBuffer', () => {
  it('keeps only the latest event per id', () => {
    const buffer = new KeyedBuffer<StreamEvent>()
    buffer.push(event(1, 0, 10))
    buffer.push(event(2, 1, 20))
    buffer.push(event(1, 2, 30))
    expect(buffer.size).toBe(2)
    expect(buffer.drain()).toEqual([event(1, 2, 30), event(2, 1, 20)])
    expect(buffer.drain()).toEqual([])
  })

  it('drops stale and repeated sequence numbers, also after a drain', () => {
    const buffer = new KeyedBuffer<StreamEvent>()
    expect(buffer.push(event(1, 5))).toBe(true)
    expect(buffer.push(event(1, 3))).toBe(false)
    expect(buffer.push(event(1, 5))).toBe(false)
    buffer.drain()
    expect(buffer.push(event(1, 4))).toBe(false)
    expect(buffer.push(event(1, 6))).toBe(true)
    expect(buffer.drain()).toEqual([event(1, 6)])
  })
})

describe('createBatchedStore', () => {
  it('requests one frame per burst and notifies subscribers once per flush', () => {
    const { source, emit } = fakeSource()
    const frames = manualFrames()
    const store = createBatchedStore(source, frames.requestFrame)
    const listener = vi.fn()
    store.subscribe(listener)

    for (let seq = 0; seq < 100; seq++) emit(event(seq % 7, seq))
    expect(frames.queued).toHaveLength(1)
    expect(listener).not.toHaveBeenCalled()

    frames.runFrame()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getSnapshot()[3].seq).toBe(94)

    frames.runFrame()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('does not schedule a frame or notify for stale events', () => {
    const { source, emit } = fakeSource()
    const frames = manualFrames()
    const store = createBatchedStore(source, frames.requestFrame)
    const listener = vi.fn()
    store.subscribe(listener)

    emit(event(1, 10))
    frames.runFrame()
    const snapshot = store.getSnapshot()
    emit(event(1, 9))
    expect(frames.queued).toHaveLength(0)
    expect(store.getSnapshot()).toBe(snapshot)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('stops listening to the source when the last subscriber leaves', () => {
    const { source, emit } = fakeSource()
    const frames = manualFrames()
    const store = createBatchedStore(source, frames.requestFrame)
    const unsubscribe = store.subscribe(() => {})
    unsubscribe()
    emit(event(1, 1))
    expect(frames.queued).toHaveLength(0)
  })
})
