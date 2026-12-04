import type { Palette } from "../types";

import { go } from "./go";
import { rust } from "./rust";
import { c } from "./c";
import { cpp } from "./cpp";
import { javascript } from "./javascript";
import { typescript } from "./typescript";
import { dart } from "./dart";
import { java } from "./java";
import { python } from "./python";
import { html } from "./html";
import { css } from "./css";

import { expandedPalettes } from "./expanded";

export const palettes: Palette[] = [
    go,
    rust,
    c,
    cpp,
    javascript,
    typescript,
    dart,
    java,
    python,
    html,
    css,
    ...expandedPalettes
];