import type { Term } from "./types";
export type TechnicalTermSegment = { text: string; term?: Term };
export function technicalTermSegments(text: string, terms: readonly Term[]): TechnicalTermSegment[];
export function technicalTermAliases(term: Term): string[];
