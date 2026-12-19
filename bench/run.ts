// Runs every strategy at every rate in headless Chromium, RUNS times each, and writes a
// results table with the median and min-max range over runs.
// Optional: --cpu-throttle=4 slows Chromium's CPU through the DevTools protocol.
import { writeFile } from 'node:fs/promises'
import { cpus, release, totalmem, type } from 'node:os'
import { chromium } from 'playwright'
import { startServer } from '../server/stream-server'
import { summarize, toMarkdown, type Result } from './stats'

const STRATEGIES = ['naive', 'batched']
const RATES = [500, 2000, 10000]
const SEED = 42
const RUNS = 3
const WARMUP_MS = 1000
const RUN_MS = 3_000
const KEY_EVERY_MS = 250
const throttleArg = process.argv.find((arg) => arg.startsWith('--cpu-throttle='))
const CPU_THROTTLE = Math.max(1, Number(throttleArg?.split('=')[1]) || 1)
const OUT_FILE = CPU_THROTTLE > 1 ? `results-cpu${CPU_THROTTLE}x.md` : 'results.md'

const server = await startServer(0, 'dist')
const browser = await chromium.launch()
const chromiumVersion = browser.version()
const results: Result[] = []

try {
  // Each round runs every case once, so a slow spell on the machine hits all cases alike.
  for (let run = 1; run <= RUNS; run++) {
    for (const rate of RATES) {
      for (const strategy of STRATEGIES) {
        const page = await browser.newPage()
        if (CPU_THROTTLE > 1) {
          const cdp = await page.context().newCDPSession(page)
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })
        }
        await page.goto(`${server.url}/?strategy=${strategy}&rate=${rate}&seed=${SEED}`)
        await page.waitForSelector('.viewport .row')
        await page.waitForTimeout(WARMUP_MS)
        await page.focus('#filter')
        await page.evaluate(() => window.__bench.reset())

        // Alternately type "1" and delete it, so the filter changes while the stream runs.
        let keys = 0
        for (const end = Date.now() + RUN_MS; Date.now() < end; keys++) {
          await page.keyboard.press(keys % 2 === 0 ? '1' : 'Backspace')
          await page.waitForTimeout(KEY_EVERY_MS)
        }

        const sample = await page.evaluate(() => window.__bench.collect())
        await page.close()
        const result = summarize(strategy, rate, keys, sample)
        results.push(result)
        console.log(`run ${run}/${RUNS}, ${strategy} @ ${rate}/s: ${JSON.stringify(result)}`)
      }
    }
  }
} finally {
  await browser.close()
  await server.close()
}

const cpu = cpus()
const machine = [
  `${cpu[0]?.model.trim()} (${cpu.length} logical cores, ${Math.round(totalmem() / 2 ** 30)} GB RAM)`,
  `${type()} ${release()}`,
  `headless Chromium ${chromiumVersion}`,
  `Node ${process.version}`,
  CPU_THROTTLE > 1 ? `CPU throttled ${CPU_THROTTLE}x` : 'no CPU throttling',
].join(', ')

const markdown = `# Results

${machine}.

Simulated stream: seed ${SEED}; each case ran ${RUNS} times for ${RUN_MS / 1000} s after ${WARMUP_MS / 1000} s warm-up, one key press every ${KEY_EVERY_MS} ms.
Produced by \`npm run bench${CPU_THROTTLE > 1 ? ` -- --cpu-throttle=${CPU_THROTTLE}` : ''}\`. Each cell is the median of the ${RUNS} runs, with the min-max range in brackets when the runs differ. One machine; compare rows with each other, not with other machines.
Keypress-to-paint comes from Event Timing, which reports only interactions of 16 ms or more; presses with no entry count as "<16".

${toMarkdown(results)}
`
await writeFile(OUT_FILE, markdown)
console.log(`\nWrote ${OUT_FILE}\n\n${markdown}`)
