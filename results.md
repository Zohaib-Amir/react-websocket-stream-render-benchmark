# Results

Intel(R) Core(TM) i9-14900 (32 logical cores, 64 GB RAM), Windows_NT 10.0.26300, headless Chromium 161.0.8219.4, Node v22.17.0, no CPU throttling.

Simulated stream: seed 42; each case ran 3 times for 3 s after 1 s warm-up, one key press every 250 ms.
Produced by `npm run bench`. Each cell is the median of the 3 runs, with the min-max range in brackets when the runs differ. One machine; compare rows with each other, not with other machines.
Keypress-to-paint comes from Event Timing, which reports only interactions of 16 ms or more; presses with no entry count as "<16".

Strategy | Events/s | Long tasks total (ms) | p95 frame interval (ms) | Keypress-to-paint p50 (ms) | Event-to-screen lag p50 (ms) | Table commits
---|---:|---:|---:|---:|---:|---:
naive | 500 | 0 | 16.7 | 16 | 12 (11-14) | 500 (488-602)
batched | 500 | 0 | 16.8 (16.7-16.8) | 16 | 11 (11-12) | 193 (193-198)
naive | 2000 | 0 (0-54) | 16.7 | 16 | 13 (12-13) | 904 (897-921)
batched | 2000 | 0 (0-64) | 16.8 | 16 (<16-16) | 12 (11-13) | 197 (197-200)
naive | 10000 | 0 (0-54) | 16.8 (16.7-16.8) | 16 (<16-16) | 16 (15-16) | 1354 (1323-1408)
batched | 10000 | 55 (0-56) | 16.8 (16.7-16.8) | 16 (<16-16) | 13 (12-13) | 195 (195-197)
