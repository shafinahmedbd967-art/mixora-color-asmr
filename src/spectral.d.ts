declare module 'spectral.js' {
  export class Color {
    constructor(...args: unknown[]);
    readonly luminance: number;
    toString(options?: { format?: string; method?: string }): string;
  }
  export function mix(...colors: [Color, number][]): Color;
}
