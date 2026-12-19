import type { BenchSample } from '../src/metrics'

/** Nearest-rank percentile, p in [0, 1]. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]
}

/** One run of one strategy at one rate. */
export interface Result {
  strategy: string
  rate: number
  longTaskMs: number
  p95FrameMs: number
  keyP50Ms: number
  lagP50Ms: number
  commits: number
  keys: number
}

const EVENT_TIMING_THRESHOLD = 16

/**
 * Event Timing only reports interactions of 16 ms or more, so key presses with no entry
 * are counted as 0 ms and shown as below the threshold.
 */
export function summarize(strategy: string, rate: number, keys: number, sample: BenchSample): Result {
  const unreported = Math.max(0, keys - sample.keyDurations.length)
  const keyDurations = [...sample.keyDurations, ...new Array<number>(unreported).fill(0)]
  return {
    strategy,
    rate,
    longTaskMs: Math.round(sample.longTaskMs),
    p95FrameMs: Math.round(percentile(sample.frameIntervals, 0.95) * 10) / 10,
    keyP50Ms: Math.round(percentile(keyDurations, 0.5)),
    lagP50Ms: Math.round(percentile(sample.lags, 0.5)),
    commits: sample.commits,
    keys,
  }
}

const showKey = (ms: number) => (ms >= EVENT_TIMING_THRESHOLD ? String(ms) : `<${EVENT_TIMING_THRESHOLD}`)

/** Median over runs, followed by the min-max range in brackets when the runs differ. */
export function spread(values: number[], show: (value: number) => string = String): string {
  const [median, min, max] = [percentile(values, 0.5), Math.min(...values), Math.max(...values)].map(show)
  return min === max ? median : `${median} (${min}-${max})`
}

/** One row per strategy and rate, in the order the cases first ran. */
export function toMarkdown(results: Result[]): string {
  const cases = new Map<string, Result[]>()
  for (const r of results) cases.set(`${r.strategy}@${r.rate}`, [...(cases.get(`${r.strategy}@${r.rate}`) ?? []), r])
  const header = [
    'Strategy | Events/s | Long tasks total (ms) | p95 frame interval (ms) | Keypress-to-paint p50 (ms) | Event-to-screen lag p50 (ms) | Table commits',
    '---|---:|---:|---:|---:|---:|---:',
  ]
  const rows = [...cases.values()].map((runs) => {
    const cell = (pick: (r: Result) => number, show?: (value: number) => string) => spread(runs.map(pick), show)
    return `${runs[0].strategy} | ${runs[0].rate} | ${cell((r) => r.longTaskMs)} | ${cell((r) => r.p95FrameMs)} | ${cell((r) => r.keyP50Ms, showKey)} | ${cell((r) => r.lagP50Ms)} | ${cell((r) => r.commits)}`
  })
  return [...header, ...rows].join('\n')
}
