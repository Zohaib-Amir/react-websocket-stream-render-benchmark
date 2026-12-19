// In-page measurements. bench/run.ts reads them through window.__bench.

export interface BenchSample {
  longTaskMs: number
  frameIntervals: number[]
  /** Event Timing durations of key interactions; only those of 16 ms or more are reported. */
  keyDurations: number[]
  lags: number[]
  commits: number
}

declare global {
  interface Window {
    __bench: { reset(): void; collect(): BenchSample }
  }
}

let since = 0
const longTasks: { start: number; duration: number }[] = []
const keyInteractions = new Map<number, { start: number; duration: number }>()
const frameIntervals: number[] = []
const lags: number[] = []
const pending: number[] = []
let commits = 0
let inFrame = false

new PerformanceObserver((list) => {
  for (const task of list.getEntries()) longTasks.push({ start: task.startTime, duration: task.duration })
}).observe({ type: 'longtask', buffered: true })

new PerformanceObserver((list) => {
  for (const entry of list.getEntries() as PerformanceEventTiming[]) {
    if (!entry.interactionId || !entry.name.startsWith('key')) continue
    const seen = keyInteractions.get(entry.interactionId)
    if (!seen || entry.duration > seen.duration) {
      keyInteractions.set(entry.interactionId, { start: entry.startTime, duration: entry.duration })
    }
  }
}).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit)

let lastFrame = 0
requestAnimationFrame(function tick(now) {
  if (lastFrame) frameIntervals.push(now - lastFrame)
  lastFrame = now
  requestAnimationFrame(tick)
})

/**
 * requestAnimationFrame that marks its callback, and the microtasks it queues, as running
 * inside a frame. A React commit there is painted in the same frame.
 */
export function requestTrackedFrame(callback: () => void): number {
  return requestAnimationFrame(() => {
    inFrame = true
    callback()
    queueMicrotask(() => (inFrame = false))
  })
}

/** Called after every table commit with the send times of on-screen values that just changed. */
export function recordCommit(sentTimes: number[]) {
  commits++
  if (sentTimes.length === 0) return
  if (inFrame) return afterPaint(sentTimes)
  pending.push(...sentTimes)
  if (pending.length === sentTimes.length) requestAnimationFrame(() => afterPaint(pending.splice(0)))
}

/** A message posted during a frame is handled after that frame's paint. */
function afterPaint(sentTimes: number[]) {
  const channel = new MessageChannel()
  channel.port1.onmessage = () => {
    const now = Date.now()
    for (const sentAt of sentTimes) lags.push(now - sentAt)
  }
  channel.port2.postMessage(null)
}

window.__bench = {
  reset() {
    since = performance.now()
    frameIntervals.length = 0
    lags.length = 0
    commits = 0
  },
  collect: () => ({
    longTaskMs: longTasks.filter((t) => t.start >= since).reduce((sum, t) => sum + t.duration, 0),
    frameIntervals: [...frameIntervals],
    keyDurations: [...keyInteractions.values()].filter((k) => k.start >= since).map((k) => k.duration),
    lags: [...lags],
    commits,
  }),
}
