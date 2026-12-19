# react-websocket-stream-render-benchmark

A 2,000-row windowed React 19 table fed simulated, seeded events by a local [ws](https://github.com/websockets/ws) WebSocket server, updated by `src/strategies/naive.ts` (setState per message, copying all rows) or `src/strategies/batched.ts` (latest event per row id, applied once per frame via [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)).

```
npm install    # Node 22+, fetches Chromium
npm run bench  # ~85 s; writes results.md
npm test
npm run dev    # http://127.0.0.1:5174/?strategy=naive (or batched)
```

## Results

i9-14900, Windows 11, headless Chromium 161 ([Playwright](https://playwright.dev)). 3 runs of 3 s per case: median (min-max).

Strategy | Events/s | Long tasks ms | p95 frame ms | Keypress p50 ms | Lag p50 ms | Commits
---|---:|---:|---:|---:|---:|---:
naive | 500 | 0 | 16.7 | 16 | 12 (11-14) | 500 (488-602)
batched | 500 | 0 | 16.8 (16.7-16.8) | 16 | 11 (11-12) | 193 (193-198)
naive | 2000 | 0 (0-54) | 16.7 | 16 | 13 (12-13) | 904 (897-921)
batched | 2000 | 0 (0-64) | 16.8 | 16 (<16-16) | 12 (11-13) | 197 (197-200)
naive | 10000 | 0 (0-54) | 16.8 (16.7-16.8) | 16 (<16-16) | 16 (15-16) | 1354 (1323-1408)
batched | 10000 | 55 (0-56) | 16.8 (16.7-16.8) | 16 (<16-16) | 13 (12-13) | 195 (195-197)

Every run: batched commits about once per frame at any rate; naive's commits rise with rate, but React's batching keeps its lag within a frame.

`npm run bench -- --cpu-throttle=4` (~3 min) writes results-cpu4x.md: at 10,000/s both lag by seconds, but only naive blocks the page; at 2,000/s naive did so in some runs (all 3 here).

Batching can add up to one frame of latency in exchange for fewer renders.

## Rough edges

Short runs keep the bench under 2 minutes. Playwright receives every WebSocket frame. Next: server-side batching, worker parsing.
