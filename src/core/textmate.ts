import type { Palette } from "../types";

export function generateTextMate(palette: Palette) {
    const s = palette.syntax;

    return [
        {
            name: "Comments",
            scope: [
                "comment",
                "punctuation.definition.comment"
            ],
            settings: {
                foreground: s.comment,
                fontStyle: "italic"
            }
        },
        {
            name: "Keywords",
            scope: [
                "keyword",
                "storage.type",
                "storage.modifier"
            ],
            settings: {
                foreground: s.keyword
            }
        },
        {
            name: "Functions",
            scope: [
                "entity.name.function",
                "support.function",
                "variable.function"
            ],
            settings: {
                foreground: s.function
            }
        },
        {
            name: "Types",
            scope: [
                "entity.name.type",
                "entity.name.class",
                "support.type",
                "support.class"
            ],
            settings: {
                foreground: s.type
            }
        },
        {
            name: "Strings",
            scope: [
                "string"
            ],
            settings: {
                foreground: s.string
            }
        },
        {
            name: "Numbers",
            scope: [
                "constant.numeric"
            ],
            settings: {
                foreground: s.number
            }
        },
        {
            name: "Constants",
            scope: [
                "constant.language",
                "constant.other",
                "variable.other.constant"
            ],
            settings: {
                foreground: s.constant
            }
        },
        {
            name: "Variables",
            scope: [
                "variable",
                "variable.other.readwrite"
            ],
            settings: {
                foreground: s.variable
            }
        },
        {
            name: "Parameters",
            scope: [
                "variable.parameter"
            ],
            settings: {
                foreground: s.parameter
            }
        },
        {
            name: "Properties",
            scope: [
                "variable.other.property",
                "variable.other.member"
            ],
            settings: {
                foreground: s.property
            }
        },
        {
            name: "Operators",
            scope: [
                "keyword.operator"
            ],
            settings: {
                foreground: s.operator
            }
        },
        {
            name: "Namespaces",
            scope: [
                "entity.name.namespace",
                "entity.name.module"
            ],
            settings: {
                foreground: s.namespace
            }
        }
    ];
}