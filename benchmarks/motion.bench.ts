import { motionPresets } from "../src/core/motion/catalog";
import { frameRanges, planFrame } from "../src/core/motion/planner";
import { tintStyles } from "../src/core/motion/tint";
import { palettes } from "../src/palettes";
import { EditorTransition } from "../src/runtime/motion/editor-renderer";
import { systemClock } from "../src/runtime/context/activity";
import { report, sample } from "./helpers/percentiles";

const lines = Array.from({ length: 120 }, (_, index) => index);

async function main(): Promise<void> {
    console.log("One frame at 120 lines, planning and range grouping (us)");
    for (const { id } of motionPresets) report(id, await sample(index => frameRanges(planFrame(id, 120, index % 20 / 20, 30), lines), 5000));
    console.log("Colour preparation per transition (us)");
    report("prism, normal", await sample(index => tintStyles("prism", palettes[index % palettes.length], "Dusk", "normal"), 3000));

    console.log("Cancellation storm: 1,000 transitions, each replaced immediately");
    let live = 0;
    const surface = {
        lineCount: 500, visibleRanges: () => [{ start: 0, end: 119 }], cursorLine: () => 10,
        createStyle: () => { live++; return { dispose: () => { live--; } }; }, paint: () => {}
    };
    const colors = tintStyles("aurora", palettes[0], "Dusk", "subtle")!;
    const gc = (globalThis as { gc?: () => void }).gc;
    gc?.();
    const heap = process.memoryUsage().heapUsed;
    const started = performance.now();
    for (let index = 0; index < 1000; index++) {
        const transition = new EditorTransition(surface, motionPresets[index % 10].id, colors, 600, systemClock, () => {});
        transition.start();
        transition.dispose();
    }
    const elapsed = performance.now() - started;
    gc?.();
    const timers = process.getActiveResourcesInfo().filter(name => name === "Timeout").length;
    console.log(`  ${elapsed.toFixed(1)} ms total; live decorations ${live}; pending timers ${timers}; heap ${gc ? `${((process.memoryUsage().heapUsed - heap) / 1024).toFixed(0)} KB` : "not measured (run with --expose-gc)"}`);
    if (live || timers) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
