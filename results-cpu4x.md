# Results

Intel(R) Core(TM) i9-14900 (32 logical cores, 64 GB RAM), Windows_NT 10.0.26300, headless Chromium 161.0.8219.4, Node v22.17.0, CPU throttled 4x.

Simulated stream: seed 42; each case ran 3 times for 3 s after 1 s warm-up, one key press every 250 ms.
Produced by `npm run bench -- --cpu-throttle=4`. Each cell is the median of the 3 runs, with the min-max range in brackets when the runs differ. One machine; compare rows with each other, not with other machines.
Keypress-to-paint comes from Event Timing, which reports only interactions of 16 ms or more; presses with no entry count as "<16".

Strategy | Events/s | Long tasks total (ms) | p95 frame interval (ms) | Keypress-to-paint p50 (ms) | Event-to-screen lag p50 (ms) | Table commits
---|---:|---:|---:|---:|---:|---:
naive | 500 | 71 (60-74) | 16.8 (16.8-33.3) | 32 (24-32) | 31 (27-40) | 551 (456-606)
batched | 500 | 99 (0-122) | 16.8 (16.7-16.8) | 32 (24-32) | 19 (19-26) | 182 (180-186)
naive | 2000 | 1097 (1093-1308) | 166.7 (166.6-200) | 104 (96-120) | 3446 (2868-4053) | 12 (11-13)
batched | 2000 | 57 (54-130) | 116.8 (116.7-133.2) | 40 (32-40) | 771 (395-1361) | 46 (45-53)
naive | 10000 | 963 (853-1012) | 166.6 (133.4-266.7) | 104 (72-112) | 10101 (9238-10974) | 13 (12-13)
batched | 10000 | 89 (59-101) | 116.7 (116.7-133.3) | 40 | 8254 (7661-8918) | 51 (51-52)
