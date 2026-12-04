import type { Palette } from "../types";

export function generateTextMate(palette: Palette) {
  const s = palette.syntax;

  return [
    { name: "Markdown headings", scope: ["markup.heading.markdown", "entity.name.section.markdown"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    { name: "Markdown links", scope: ["markup.underline.link.markdown", "string.other.link.title.markdown"], settings: { foreground: s.function } },
    { name: "Markdown inline code", scope: ["markup.inline.raw.markdown"], settings: { foreground: s.string } },
    { name: "Data keys", scope: ["support.type.property-name.json", "support.type.property-name.json.comments", "entity.name.tag.yaml", "variable.key.toml"], settings: { foreground: s.property } },
    {
      name: "Comments",
      scope: ["comment", "punctuation.definition.comment"],
      settings: {
        foreground: s.comment,
        fontStyle: "italic",
      },
    },
    {
      name: "Keywords",
      scope: ["keyword", "storage.type", "storage.modifier"],
      settings: {
        foreground: s.keyword,
      },
    },
    {
      name: "Functions",
      scope: ["entity.name.function", "support.function", "variable.function"],
      settings: {
        foreground: s.function,
      },
    },
    {
      name: "Types",
      scope: [
        "entity.name.type",
        "entity.name.class",
        "support.type",
        "support.class",
      ],
      settings: {
        foreground: s.type,
      },
    },
    {
      name: "Strings",
      scope: ["string"],
      settings: {
        foreground: s.string,
      },
    },
    {
      name: "Numbers",
      scope: ["constant.numeric"],
      settings: {
        foreground: s.number,
      },
    },
    {
      name: "Constants",
      scope: ["constant.language", "constant.other", "variable.other.constant"],
      settings: {
        foreground: s.constant,
      },
    },
    {
      name: "Variables",
      scope: ["variable", "variable.other.readwrite"],
      settings: {
        foreground: s.variable,
      },
    },
    {
      name: "Parameters",
      scope: ["variable.parameter"],
      settings: {
        foreground: s.parameter,
      },
    },
    {
      name: "Properties",
      scope: ["variable.other.property", "variable.other.member"],
      settings: {
        foreground: s.property,
      },
    },
    {
      name: "Operators",
      scope: ["keyword.operator"],
      settings: {
        foreground: s.operator,
      },
    },
    {
      name: "Namespaces",
      scope: ["entity.name.namespace", "entity.name.module"],
      settings: {
        foreground: s.namespace,
      },
    },
    {
      name: "HTML and JSX Tags",
      scope: ["entity.name.tag"],
      settings: {
        foreground: s.keyword,
      },
    },
    {
      name: "HTML and JSX Attributes",
      scope: ["entity.other.attribute-name"],
      settings: {
        foreground: s.property,
      },
    },
    {
      name: "HTML Tag Punctuation",
      scope: ["punctuation.definition.tag"],
      settings: {
        foreground: s.operator,
      },
    },
    {
      name: "CSS Selectors",
      scope: [
        "entity.other.attribute-name.class.css",
        "entity.other.attribute-name.id.css",
      ],
      settings: {
        foreground: s.function,
      },
    },
    {
      name: "CSS Properties",
      scope: ["support.type.property-name.css"],
      settings: {
        foreground: s.property,
      },
    },
    {
      name: "CSS Property Values",
      scope: ["support.constant.property-value.css"],
      settings: {
        foreground: s.keyword,
      },
    },
    {
      name: "CSS Pseudo Selectors",
      scope: [
        "entity.other.attribute-name.pseudo-class.css",
        "entity.other.attribute-name.pseudo-element.css",
      ],
      settings: {
        foreground: s.type,
      },
    },
    {
      name: "CSS Units and Colours",
      scope: [
        "keyword.other.unit.css",
        "constant.other.color.css",
        "constant.other.color.rgb-value.css",
      ],
      settings: {
        foreground: s.number,
      },
    },
  ];
}
