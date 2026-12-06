# benchmarks

Data Grid scenarios from spec §14, measured with Playwright on the production build of the playground's `/base/grid` (100,000 rows × 50 columns, columns 2-11 editable).

```bash
bun run bench                  # builds the playground, serves it on :3102, prints a table
BENCH_STRICT=1 bun run bench   # the same, and a missed criterion fails the run
```

This is a **local** run, not the "CI hardware" run that §14 asks for, and its pass criteria are not all the §14 numbers word for word. The table prints the criterion next to every result, and the machine under it. Read a result as "this machine, these criteria", never as "meets §14".

| Scenario | §14 says | Criterion used here | How it is measured (`grid.bench.ts`) |
|---|---|---|---|
| Scroll | 60 fps, no long task over 50 ms | fps ≥ 58 (a 60 Hz frame loop through timers jitters), and zero long tasks | 1 s of warm-up wheel input, then 5 s of real wheel input (down and sideways); frame times from `requestAnimationFrame`, long tasks from a `PerformanceObserver`. The run fails if the grid did not scroll more than 10,000 px down and 500 px sideways in the measured 5 s |
| Edit → commit | < 16 ms | p95 of 30 edits < 16 ms (max is printed, not judged) | By keyboard; from the Enter keydown event until the new text is in the DOM, so input delivery is included. The first edit is a warm-up: reported apart, not in the statistics. The next frame is printed too, as an estimate, and not judged |
| Paste 1,000 × 10 TSV | < 200 ms | max of 10 pastes < 200 ms, to the next-frame estimate | A `paste` event with a `DataTransfer`; the clock starts at the dispatch. All 10 columns (2-11) are editable, so all 10,000 cells are written. After the timing, the last row's last column is scrolled into view and checked, so a paste that wrote nothing fails. The first paste is a warm-up, reported apart |

"Next frame estimate" is the time of a message task queued from a `requestAnimationFrame` callback. It runs after that frame is produced, so it is an estimate of the paint, not a measured paint time, and it is rounded up to a 60 Hz frame.

A miss only fails the run with `BENCH_STRICT=1`: CI hardware varies, so the benchmarks are not part of the required CI job.
