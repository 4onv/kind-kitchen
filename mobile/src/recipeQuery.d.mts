/** Correct recognized food-word typos while preserving modifiers and quantities. */
export declare function normalizeRecipeQuery(input: string): string;
/** Case-insensitive identity of the entire corrected request, not a dish match. */
export declare function recipeQueryKey(input: string): string;
