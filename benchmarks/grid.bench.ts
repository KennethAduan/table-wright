import os from "node:os";
import { expect, test, type Page } from "@playwright/test";

// Spec §14 asks for 60 fps, no long task over 50 ms, edit → commit < 16 ms and paste 1,000 × 10 < 200 ms on CI hardware.
// This script runs on the local machine and judges with the criteria below. They are printed with the results, because a run is
// only a claim about those exact criteria. Not one of them is "meets §14 on CI". Budgets fail the run only with BENCH_STRICT=1.
const STRICT = process.env.BENCH_STRICT === "1";
const FPS_MIN = 58; // §14 says 60. A 60 Hz frame loop measured through timers jitters, so 58 is accepted here.
const EDIT_P95_MAX = 16; // ms, judged on the p95 of 30 edits. §14 says < 16 ms without naming a percentile; the max is printed, not judged.
const PASTE_MAX = 200; // ms, judged on the slowest of 10 pastes, to the next-frame estimate.

const EDITS = 30;
const PASTES = 10;
const ROW_HEIGHT = 36; // the grid's default `rowHeight`

const rows: string[][] = [];
const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
  return { median: at(0.5), p95: at(0.95), max: s[s.length - 1]! };
};
const ms = (n: number) => `${n.toFixed(1)} ms`;
const summary = (xs: number[]) => {
  const { median, p95, max } = stats(xs);
  return `median ${ms(median)}, p95 ${ms(p95)}, max ${ms(max)}`;
};

/** Records one scenario: prints it in the final table, and fails only in strict mode. */
function report(scenario: string, criterion: string, measured: string, ok: boolean | null) {
  rows.push([scenario, criterion, measured, ok === null ? "info" : ok ? "ok" : "OVER"]);
  if (STRICT && ok !== null) expect(ok, `${scenario}: ${measured} (criterion ${criterion})`).toBe(true);
}

test.afterAll(async ({ browser }) => {
  const cpu = os.cpus();
  console.log(`\nMachine: ${cpu[0]?.model} × ${cpu.length}, ${Math.round(os.totalmem() / 2 ** 30)} GB, ${os.platform()} ${os.arch()}, Chromium ${browser.version()} (headless)`);
  console.log("Local run. The criteria are the ones in the table, which are not the CI-hardware budgets of spec §14.");
  console.table(rows.map(([scenario, criterion, measured, verdict]) => ({ scenario, criterion, measured, verdict })));
});

type Timing = { commit: number; nextFrame: number };

async function openGrid(page: Page) {
  // In the page: resolves once cell (row, col) shows `text`. `commit` is when the DOM changed (React's commit);
  // `nextFrame` is an estimate of the next paint (the callback after the next requestAnimationFrame, run from a message task). Both are ms since `t0`.
  await page.addInitScript(() => {
    (window as unknown as { __timeCell: unknown }).__timeCell = (row: number, col: number, text: string, t0: number) =>
      new Promise<Timing>((resolve) => {
        const grid = document.querySelector("[role=grid]")!;
        const target = () => grid.querySelector(`[role=row][aria-rowindex="${row + 2}"] [role=gridcell][aria-colindex="${col}"]`);
        const seen = new MutationObserver((_, obs) => {
          if (target()?.textContent !== text) return;
          obs.disconnect();
          const commit = performance.now() - t0;
          requestAnimationFrame(() => {
            const ch = new MessageChannel();
            ch.port1.onmessage = () => resolve({ commit, nextFrame: performance.now() - t0 });
            ch.port2.postMessage(0);
          });
        });
        seen.observe(grid, { subtree: true, childList: true, characterData: true });
      });
  });
  await page.goto("/base/grid");
  await expect(page.getByRole("gridcell", { name: "Ada 0" }).first()).toBeVisible();
}

test("scroll 100,000 × 50: frame rate and long tasks", async ({ page }) => {
  await openGrid(page);
  const grid = page.getByRole("grid");
  const box = (await grid.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

  // Wheel input for `seconds`: down all the way, sideways back and forth.
  const wheel = async (seconds: number) => {
    const end = Date.now() + seconds * 1000;
    for (let i = 0; Date.now() < end; i++) {
      await page.mouse.wheel(Math.floor(i / 30) % 2 ? -120 : 120, 360);
      await page.waitForTimeout(8);
    }
  };
  await wheel(1); // warm-up: not measured
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __long: number[]; __stop: boolean; __pos: number[] };
    const el = document.querySelector("[role=grid]")!;
    w.__frames = [];
    w.__long = [];
    w.__stop = false;
    w.__pos = [el.scrollTop, el.scrollTop, el.scrollLeft, el.scrollLeft]; // top min, top max, left min, left max
    el.addEventListener("scroll", () => {
      w.__pos = [Math.min(w.__pos[0]!, el.scrollTop), Math.max(w.__pos[1]!, el.scrollTop), Math.min(w.__pos[2]!, el.scrollLeft), Math.max(w.__pos[3]!, el.scrollLeft)];
    });
    new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(e.duration))).observe({ type: "longtask" });
    const tick = (t: number) => {
      w.__frames.push(t);
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await wheel(5);
  const { frames, long, pos } = await page.evaluate(async () => {
    const w = window as unknown as { __frames: number[]; __long: number[]; __stop: boolean; __pos: number[] };
    w.__stop = true;
    await new Promise((r) => setTimeout(r, 100)); // let the observer deliver its last entries
    return { frames: w.__frames, long: w.__long, pos: w.__pos };
  });
  // The wheel must have moved the grid in both directions during the measured seconds, or the numbers below measure a half-idle page.
  expect(pos[1]! - pos[0]!, "vertical scroll during the measured 5 s").toBeGreaterThan(10_000);
  expect(pos[3]! - pos[2]!, "horizontal scroll during the measured 5 s").toBeGreaterThan(500);

  const deltas = frames.slice(1).map((t, i) => t - frames[i]!);
  const fps = (frames.length - 1) / ((frames.at(-1)! - frames[0]!) / 1000);
  const { p95, max } = stats(deltas);
  const slowest = Math.max(0, ...long);
  report(
    "scroll fps (5 s after a 1 s warm-up)",
    `fps ≥ ${FPS_MIN}`,
    `${fps.toFixed(1)} fps, frame p95 ${ms(p95)}, max ${ms(max)}; scrolled ${Math.round(pos[1]! - pos[0]!)} px down, ${Math.round(pos[3]! - pos[2]!)} px sideways`,
    fps >= FPS_MIN,
  );
  report("scroll long tasks", "none over 50 ms", `${long.length} (slowest ${ms(slowest)})`, long.length === 0);
});

test("edit a cell and commit", async ({ page }) => {
  await openGrid(page);
  await page.getByRole("gridcell", { name: "Ada 0" }).first().click();
  const commits: number[] = [];
  const frames: number[] = [];
  for (let i = 0; i <= EDITS; i++) {
    const text = `e${i}`;
    await page.keyboard.type(text); // a printable key starts editing and replaces the value
    // Armed on the Enter keydown itself (window capture runs before React), so the time starts at the key event.
    await page.evaluate(
      ({ row, text }) =>
        addEventListener(
          "keydown",
          (e) => {
            if (e.key === "Enter") (window as unknown as { __probe: unknown }).__probe = (window as unknown as { __timeCell: (...a: unknown[]) => unknown }).__timeCell(row, 2, text, e.timeStamp);
          },
          { capture: true, once: true },
        ),
      { row: i, text },
    );
    await page.keyboard.press("Enter"); // commits, moves down
    const t = await page.evaluate(() => (window as unknown as { __probe: Promise<Timing> }).__probe);
    commits.push(t.commit);
    frames.push(t.nextFrame);
  }
  // Edit 0 is a warm-up (first JIT, first editor mount): reported apart, not in the statistics.
  report("edit → commit (keydown to DOM)", `p95 < ${EDIT_P95_MAX} ms over ${EDITS} edits`, `${summary(commits.slice(1))}; first (warm-up) edit ${ms(commits[0]!)}`, stats(commits.slice(1)).p95 < EDIT_P95_MAX);
  report("edit → next frame estimate", "not judged", summary(frames.slice(1)), null);
});

test("paste 1,000 × 10 TSV", async ({ page }) => {
  await openGrid(page);
  await page.getByRole("gridcell", { name: "Ada 0" }).first().click(); // a paste lands on the active cell: row 0, Name
  // Columns 2-11 are all editable: text, number, select, date, checkbox, then five numbers. Every one of the 10,000 cells is written.
  const tsv = (run: number) =>
    Array.from({ length: 1000 }, (_, r) =>
      [`P${run}-${r}`, r % 97, r % 2 ? "done" : "open", `2027-01-${String((r % 28) + 1).padStart(2, "0")}`, r % 2 ? "TRUE" : "FALSE", 1, 2, 3, 4, run * 1000 + r].join("\t"),
    ).join("\n");
  const commits: number[] = [];
  const frames: number[] = [];
  for (let run = 0; run <= PASTES; run++) {
    const t = await page.evaluate(
      async ({ text, first }) => {
        const dt = new DataTransfer();
        dt.setData("text/plain", text);
        const cell = document.querySelector("[role=gridcell][data-active]")!;
        const t0 = performance.now(); // the clock starts here, at the dispatch
        const done = (window as unknown as { __timeCell: (...a: unknown[]) => Promise<Timing> }).__timeCell(0, 2, first, t0);
        cell.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
        return done;
      },
      { text: tsv(run), first: `P${run}-0` },
    );
    // Timing is over. The far corner (last row, last column of the block) is off screen, so scroll to it and check it was written.
    await page.getByRole("grid").evaluate((el, top) => {
      el.scrollTop = top;
      el.scrollLeft = 1000;
    }, 999 * ROW_HEIGHT);
    await expect(page.locator('[role=row][aria-rowindex="1001"] [role=gridcell][aria-colindex="11"]')).toHaveText(String(run * 1000 + 999));
    await page.getByRole("grid").evaluate((el) => el.scrollTo(0, 0));
    await expect(page.locator("[role=gridcell][data-active]")).toBeVisible();
    commits.push(t.commit);
    frames.push(t.nextFrame);
  }
  // Paste 0 is a warm-up, reported apart. The next-frame time is an estimate: a rAF callback, then a message task.
  report("paste 1,000 × 10 TSV → DOM", "not judged", `${summary(commits.slice(1))}; first (warm-up) paste ${ms(commits[0]!)}`, null);
  report("paste 1,000 × 10 TSV → next frame estimate", `max < ${PASTE_MAX} ms over ${PASTES} pastes`, `${summary(frames.slice(1))}; first (warm-up) paste ${ms(frames[0]!)}`, stats(frames.slice(1)).max < PASTE_MAX);
});
