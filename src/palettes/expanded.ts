import { buildPalette } from "../core/palette-builder";
import type { HexColor, Palette } from "../types";

const definitions: [string, string, HexColor, string[]][] = [
    ["vellum", "Vellum", "#A5B4FC", ["markdown"]],
    ["amber", "Amber", "#E5C07B", ["json", "jsonc"]],
    ["copper", "Copper", "#D19A66", ["yaml"]],
    ["dune", "Dune", "#C4A484", ["toml"]],
    ["lagoon", "Lagoon", "#56B6C2", ["xml"]],
    ["silver", "Silver", "#A6A6A6", ["plaintext"]],
    ["sage", "Sage", "#98C379", ["csv", "tsv"]],
    ["violet", "Violet", "#A78BFA", ["csharp"]],
    ["orchid", "Orchid", "#C084FC", ["kotlin"]],
    ["coral", "Coral", "#FB923C", ["swift"]],
    ["crimson", "Crimson", "#E06C75", ["ruby"]],
    ["indigo", "Indigo", "#818CF8", ["php"]],
    ["cobalt", "Cobalt", "#6366F1", ["lua"]],
    ["aurum", "Aurum", "#FBBF24", ["zig"]],
    ["amaranth", "Amaranth", "#A855F7", ["elixir"]],
    ["lilac", "Lilac", "#C4B5FD", ["haskell"]],
    ["mint", "Mint", "#86EFAC", ["shellscript"]],
    ["azure", "Azure", "#60A5FA", ["powershell"]],
    ["aquamarine", "Aquamarine", "#2DD4BF", ["fish"]],
    ["ocean", "Ocean", "#38BDF8", ["dockerfile"]],
    ["iris", "Iris", "#A78BFA", ["terraform", "terraform-vars", "hcl"]],
    ["slate", "Slate", "#94A3B8", ["makefile"]],
    ["olive", "Olive", "#A3E635", ["dotenv"]],
    ["ash", "Ash", "#D4D4D4", ["ini", "properties"]],
    ["turquoise", "Turquoise", "#22D3EE", ["sql"]],
    ["frost", "Frost", "#67E8F9", ["javascriptreact", "typescriptreact"]],
    ["jade", "Jade", "#42B883", ["vue"]],
    ["salmon", "Salmon", "#FB7185", ["svelte"]],
    ["rose", "Rose", "#F472B6", ["scss", "sass", "less"]],
    ["magenta", "Magenta", "#E879F9", ["graphql"]],
    ["steel", "Steel", "#94A3B8", ["prisma"]]
];

export const expandedPalettes: Palette[] = definitions.map(([id, name, seed, languages]) =>
    ({ ...buildPalette({ id: `custom-${id}`, name, seed, languages, harmony: "analogous", darkness: 0.65, saturation: 0.5 }), id })
);
