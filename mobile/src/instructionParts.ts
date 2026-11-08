// Conditions and cautions can govern an earlier sentence. Keep that context on
// one card rather than requiring the learner to act before seeing its qualifier.
const linkedContext = /\b(?:if|unless|until|before|after|only|without|never|stop|warning|caution|hot|warm|cool|cooled|cooling|sharp|knife|knives|burn|burns|scald|helper|adult|supervision|safe|safely|unsafe|wait|rest)\b|\bdo not\b|\bdon[’']t\b|\b\d+(?:[.,]\d+)?\s*(?:seconds?|minutes?|hours?)\b/i;
const abbreviation = /\b(?:tsp|tbsp|ml|l|g|kg|oz|lb|lbs|dr|mr|mrs|ms|e\.g|i\.e)\.$/i;

/** Page only independent sentences. Never remove content or separate a safety condition. */
export function instructionParts(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (linkedContext.test(normalized)) return [normalized];
  return readingParts(normalized);
}

/** For a read-only warning sequence: all cards must be read before the action opens. */
export function readingParts(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const sentences = normalized.match(/.*?[.!?]["'”’)\]]*(?=\s+["“'‘(\[]*[\p{Lu}\d]|$)|.+$/gu)?.map(part => part.trim()).filter(Boolean) || [normalized];
  const parts: string[] = [];
  for (const sentence of sentences) {
    const last = parts[parts.length - 1];
    if (last && abbreviation.test(last.replace(/["'”’)\]]+$/, ""))) parts[parts.length - 1] += " " + sentence;
    else parts.push(sentence);
  }
  return parts;
}

export function cookingParts(step: { title: string; instruction: string }): string[] {
  const parts = instructionParts(step.instruction);
  return step.title.replace(/[.!?]+$/, "").toLowerCase() === step.instruction.trim().replace(/[.!?]+$/, "").toLowerCase()
    ? parts : [step.title, ...parts];
}
