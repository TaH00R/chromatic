export type HexColor = `#${string}`;

export type Variant = "Mist" | "Dusk" | "Deep";

export interface SyntaxPalette {
    keyword: HexColor;
    function: HexColor;
    type: HexColor;
    string: HexColor;
    number: HexColor;
    variable: HexColor;
    parameter: HexColor;
    property: HexColor;
    constant: HexColor;
    comment: HexColor;
    operator: HexColor;
    namespace: HexColor;
}

export interface Palette {
    id: string;
    name: string;
    languages: string[];

    background: HexColor;
    foreground: HexColor;
    accent: HexColor;

    syntax: SyntaxPalette;
}

export interface ThemeVariant {
    name: Variant;
    lightnessOffset: number;
    chromaMultiplier: number;
}

export interface ThemeContribution {
    label: string;
    uiTheme: "vs-dark";
    path: string;
}