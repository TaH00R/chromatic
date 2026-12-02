import type { Palette } from "../types";

export function generateSemantic(palette: Palette) {
    const s = palette.syntax;

    return {
        "namespace": s.namespace,
        "type": s.type,
        "class": s.type,
        "enum": s.type,
        "interface": s.type,
        "struct": s.type,
        "typeParameter": s.type,

        "function": s.function,
        "method": s.function,
        "macro": s.function,

        "function.declaration": {
            foreground: s.function,
            bold: true
        },

        "method.declaration": {
            foreground: s.function,
            bold: true
        },

        "variable": s.variable,
        "parameter": s.parameter,
        "property": s.property,

        "variable.readonly": s.constant,
        "property.readonly": s.constant,
        "enumMember": s.constant,

        "keyword": s.keyword,
        "modifier": s.keyword,
        "operator": s.operator,

        "string": s.string,
        "number": s.number,

        "comment": {
            foreground: s.comment,
            italic: true
        },

        "decorator": s.constant,

        "*.deprecated": {
            strikethrough: true
        }
    };
}