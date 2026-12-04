import { copyEditorState } from "../src/studio/clone";
import {
    performance
} from "node:perf_hooks";

import {
    createEditorState,
    updateColor,
    toggleColorLock,
    regenerateColors,
    correctContrast,
    measurePalette,
    previewEditor,
    canSaveEditor
} from "../src/studio/editor";

import {
    EditorHistory
} from "../src/studio/history";

import type {
    HexColor
} from "../src/types";

import type {
    EditorState
} from "../src/studio/editor-types";

function benchmark(
    name: string,
    iterations: number,
    operation: (index: number) => unknown
): void {
    let sink: unknown;

    for (
        let index = 0;
        index < 500;
        index++
    ) {
        sink = operation(index);
    }

    const start =
        performance.now();

    for (
        let index = 0;
        index < iterations;
        index++
    ) {
        sink = operation(index);
    }

    const elapsed =
        performance.now() - start;

    void sink;

    console.log(`\n${name}`);

    console.log(
        `  Operations: ${iterations}`
    );

    console.log(
        `  Duration: ${elapsed.toFixed(3)} ms`
    );

    console.log(
        `  Time/op: ${
            (
                elapsed /
                iterations *
                1000
            ).toFixed(3)
        } us`
    );

    console.log(
        `  Ops/sec: ${
            Math.round(
                iterations /
                elapsed *
                1000
            )
        }`
    );
}

const initial =
    createEditorState({
        name: "Editor Benchmark",
        seed: "#A78BFA",
        harmony: "analogous",
        darkness: 0.7,
        saturation: 0.6
    });

const seeds: HexColor[] = [
    "#A78BFA",
    "#79C9D5",
    "#EBA987",
    "#A8C99C",
    "#E6C677",
    "#D5B3E8"
];

const history =
    new EditorHistory<EditorState>(
        initial,
        100,
        copyEditorState
    );

let locked =
    toggleColorLock(
        initial,
        "keyword"
    );

locked =
    toggleColorLock(
        locked,
        "function"
    );

locked =
    toggleColorLock(
        locked,
        "background"
    );

let invalid =
    updateColor(
        initial,
        "keyword",
        initial.palette.background
    );

invalid =
    updateColor(
        invalid,
        "function",
        invalid.palette.background
    );

console.log(
    "========== CHROMATIC ADVANCED EDITOR =========="
);

benchmark(
    "Individual colour edit",
    20000,
    index =>
        updateColor(
            initial,
            "keyword",
            seeds[
                index % seeds.length
            ]
        )
);

benchmark(
    "Toggle colour lock",
    20000,
    () =>
        toggleColorLock(
            initial,
            "keyword"
        )
);

benchmark(
    "Measure complete palette contrast",
    20000,
    () =>
        measurePalette(
            initial.palette
        )
);

benchmark(
    "Contrast correction",
    10000,
    () =>
        correctContrast(invalid)
);

benchmark(
    "Regenerate palette with three locked colours",
    10000,
    index =>
        regenerateColors(
            locked,
            {
                ...locked.options,
                seed:
                    seeds[
                        index % seeds.length
                    ]
            }
        )
);

benchmark(
    "Generate editor preview",
    10000,
    () =>
        previewEditor(initial)
);

benchmark(
    "Validate base and all three variants",
    10000,
    () =>
        canSaveEditor(initial)
);

benchmark(
    "History commit with colour edit",
    20000,
    index =>
        history.commit(
            updateColor(
                history.value,
                "keyword",
                seeds[
                    index % seeds.length
                ]
            )
        )
);

benchmark(
    "Undo and redo cycle",
    20000,
    () => {
        history.undo();
        history.redo();
    }
);

benchmark(
    "Complete editing pipeline",
    10000,
    index => {
        const edited =
            updateColor(
                initial,
                "keyword",
                index % 2 === 0
                    ? "#FFFFFF"
                    : "#EEEEEE"
            );

        const preview =
            previewEditor(edited);

        const valid =
            canSaveEditor(edited);

        return JSON.stringify({
            state: edited,
            preview,
            baseContrast:
                measurePalette(
                    edited.palette
                ),
            valid
        });
    }
);

console.log(
    `\nUndo entries: ${history.undoCount}`
);

console.log(
    `Redo entries: ${history.redoCount}`
);

console.log(
    "==============================================="
);