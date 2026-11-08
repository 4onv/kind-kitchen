import type { Recipe, Term } from "./types";

export type RecipeCommand =
  | { kind: "next" | "previous" | "repeat" | "start" | "ingredients" | "tools" | "timer-start" | "timer-pause" | "timer-reset" | "stop" | "break" | "help" | "commands" | "reviewed" | "helper-ready" | "space-ready" }
  | { kind: "explain"; term: Term }
  | { kind: "unknown" };

const words = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export type RecipeInterruption = "pause" | "next" | "repeat";

/** During narration, ordinary commands and quoted/echoed phrases must do nothing. */
export function parseRecipeInterruption(transcript: string, spokenText = ""): RecipeInterruption | null {
  if (typeof transcript !== "string" || transcript.length > 500) return null;
  const phrase = words(transcript);
  const spoken = words(spokenText);
  if (/(?:^| )hey kitchen(?: |$)/.test(spoken)) return null;
  const wake = [...phrase.matchAll(/\bhey kitchen\b/g)];
  if (wake.length !== 1) return null;
  const prefix = phrase.slice(0, wake[0].index).trim();
  if (prefix && (/\b(?:no|not|dont|never|cannot|cant|wont|shouldnt|wouldnt|avoid)\b/.test(prefix) || !(" " + spoken + " ").includes(" " + prefix + " "))) return null;
  const command = phrase.slice(wake[0].index! + "hey kitchen".length).trim();
  if (command === "pause" || command === "pause reading") return "pause";
  if (command === "next step") return "next";
  if (command === "repeat") return "repeat";
  return null;
}

/** Reserve the wake phrase for the user, including inside generated recipe text. */
export function narrationWithoutWakePhrase(text: string): string {
  return text.replace(/\bhey[\s\p{P}]+kitchen\b/giu, "your cooking helper");
}
const phrases: Record<string, Exclude<RecipeCommand["kind"], "explain" | "unknown">> = {
  "done": "next", "im done": "next", "next": "next", "next step": "next", "done next step": "next",
  "i am done": "next", "i am done this step": "next", "im done this step": "next",
  "i am finished": "next", "i finished this step": "next", "im finished": "next",
  "previous": "previous", "previous step": "previous", "go back": "previous",
  "repeat": "repeat", "repeat that": "repeat", "read step": "repeat", "read the step": "repeat", "read this step": "repeat",
  "start cooking": "start", "lets cook": "start",
  "ingredients": "ingredients", "read ingredients": "ingredients", "read the ingredients": "ingredients",
  "tools": "tools", "read tools": "tools", "read the tools": "tools",
  "start timer": "timer-start", "start the timer": "timer-start", "resume timer": "timer-start",
  "pause timer": "timer-pause", "pause the timer": "timer-pause",
  "reset timer": "timer-reset", "reset the timer": "timer-reset",
  "stop listening": "stop", "turn off microphone": "stop", "microphone off": "stop",
  "take a break": "break", "pause cooking": "break",
  "help": "help", "i need help": "help", "get help": "help",
  "what can i say": "commands", "voice commands": "commands",
  "my helper and i have checked this recipe": "reviewed",
  "my helper is here and we are ready": "helper-ready",
  "my trusted helper is here and we are ready": "helper-ready",
  "i have checked my space and i am ready": "space-ready",
  "i checked my space and im ready": "space-ready",
};

/** Exact supported phrases only. Negations, compound instructions, and unknown speech do nothing. */
export function parseRecipeCommand(text: string, terms: Term[] = []): RecipeCommand {
  if (typeof text !== "string" || text.length > 240) return { kind: "unknown" };
  const phrase = words(text).replace(/^hey kitchen /, "").replace(/^please /, "").replace(/ please$/, "");
  if (phrases[phrase]) return { kind: phrases[phrase] };
  const explanation = phrase.match(/^(?:explain|what is|what does) (.+?)(?: mean)?$/)?.[1]?.replace(/^(?:a|an|the) /, "");
  if (explanation) {
    const term = terms.find(item => words(item.title) === explanation);
    if (term) return { kind: "explain", term };
  }
  return { kind: "unknown" };
}

export type CommandContext = {
  recipe: Recipe;
  screen: "home" | "detail" | "cook" | "done";
  step: number;
  helperChecked: boolean;
  safetyAccepted: boolean;
  remaining: number;
  timerRunning: boolean;
};
export type CommandPlan = {
  action: "none" | "speak" | "start" | "next" | "previous" | "reviewed" | "accept-safety" | "timer-start" | "timer-pause" | "timer-reset" | "stop" | "break" | "help";
  message: string;
};

export function safetyVoicePrompt(context: CommandContext): string {
  const safety = context.recipe.steps[context.step]?.safety;
  return safety?.helper
    ? 'When your helper is with you and you are both ready, say: "My helper is here and we are ready." This will open the step.'
    : 'After checking your space, say: "I have checked my space and I am ready." This will open the step.';
}

export function recipeStepSpeech(context: CommandContext): string {
  const step = context.recipe.steps[context.step];
  if (!step) return "Choose a recipe first.";
  if (step.safety && !context.safetyAccepted) return `${step.safety.title}. ${step.safety.message} ${safetyVoicePrompt(context)}`;
  return `Step ${context.step + 1}. ${step.title}. ${step.instruction}${step.timer ? ' Say "start timer" when you are ready for the timer.' : ' Say "done" when you have finished this step.'}`;
}

/** Safety decisions stay deterministic and use current UI state, never model-generated actions. */
export function planRecipeCommand(command: RecipeCommand, context: CommandContext): CommandPlan {
  const say = (message: string): CommandPlan => ({ action: "speak", message });
  if (command.kind === "unknown") return { action: "none", message: 'I did not recognize a command. Try "repeat" or "what can I say".' };
  if (command.kind === "stop") return { action: "stop", message: "Microphone off. You can still use the buttons." };
  if (command.kind === "break") return { action: "break", message: "Microphone off. Stay on this step. Ask your helper to make any hot equipment safe before taking a break. Your timer keeps running while this app stays open." };
  if (command.kind === "help") return { action: "help", message: "Stay on this step. Ask your trusted helper to join you. I have turned off the microphone. Any running timer will keep going." };
  if (context.screen !== "detail" && context.screen !== "cook") return { action: "none", message: "Open a recipe to use voice commands." };
  const step = context.recipe.steps[context.step];
  const gated = context.screen === "cook" && !!step.safety && !context.safetyAccepted;
  if (command.kind === "ingredients") return say(`Check every ingredient label. ${context.recipe.allergens.length ? "Contains " + context.recipe.allergens.join(", ") + "." : "Allergy information is not complete."} You need: ${context.recipe.ingredients.map(i => `${i.amount} ${i.name}`).join(". ")}.`);
  if (command.kind === "tools") return say(`Tools and equipment: ${context.recipe.tools.join(". ")}.`);
  if (command.kind === "explain") return say(`${command.term.title}. ${command.term.description} ${command.term.tip}`);
  if (command.kind === "commands") return say(context.screen === "detail"
    ? 'Say "ingredients", "tools", or "start cooking". Say "stop listening" to turn off the microphone.'
    : gated ? safetyVoicePrompt(context) : 'Say "done", "previous step", "repeat", "start timer", "pause timer", or "explain" followed by a word on this step. Say "stop listening" to turn off the microphone.');
  if (command.kind === "repeat") return say(context.screen === "cook" ? recipeStepSpeech(context) : `${context.recipe.title}. ${context.recipe.description} Say "ingredients" or "tools" to hear what you need. Say "start cooking" when ready.`);
  if (command.kind === "reviewed") return context.screen === "detail" && context.recipe.origin === "gemini"
    ? { action: "reviewed", message: 'Recipe check confirmed. Say "start cooking" when you are ready.' }
    : say("The recipe review confirmation belongs on the recipe's ingredients screen.");
  if (command.kind === "start") {
    if (context.screen !== "detail") return say('You are already cooking. Say "repeat" to hear this step.');
    if (context.recipe.origin === "gemini" && !context.helperChecked) return say('First, check the ingredients, amounts, allergy labels, tools, times, and safety instructions with your helper. When finished, say: "My helper and I have checked this recipe." This confirms the recipe review.');
    return { action: "start", message: "Starting step one." };
  }
  if (context.screen !== "cook") return say('Say "start cooking" to begin the steps.');
  if (command.kind === "helper-ready" || command.kind === "space-ready") {
    if (!gated) return say('There is no safety check waiting. Say "repeat" to hear the step.');
    if (step.safety!.helper && command.kind !== "helper-ready") return say(safetyVoicePrompt(context));
    return { action: "accept-safety", message: `Safety check confirmed. Opening the step. ${recipeStepSpeech({ ...context, safetyAccepted: true })}` };
  }
  if (gated) return say(`${step.safety!.message} ${safetyVoicePrompt(context)}`);
  if (command.kind === "next") {
    if (step.timer && (context.remaining > 0 || context.timerRunning)) return say(context.timerRunning
      ? 'The timer is still running. Finish this timed step before moving on.'
      : 'This step has a timer to finish. Say "start timer" to continue the timer.');
    return { action: "next", message: context.step === context.recipe.steps.length - 1 ? `You made ${context.recipe.title}. Take a moment to enjoy it.` : "Moving to the next step." };
  }
  if (command.kind === "previous") {
    if (context.timerRunning || (step.timer && context.remaining > 0 && context.remaining < step.timer)) return say('Finish the current timer before changing steps. Say "repeat" to hear this step again.');
    return context.step > 0 ? { action: "previous", message: "Going to the previous step." } : say("This is the first step.");
  }
  if (command.kind.startsWith("timer-")) {
    if (!step.timer) return say("This step does not have a timer.");
    if (command.kind === "timer-start") return context.timerRunning ? say("The timer is already running.") : { action: "timer-start", message: `Starting the timer for ${context.remaining || step.timer} seconds.` };
    if (command.kind === "timer-pause") return context.timerRunning ? { action: "timer-pause", message: 'Timer paused. Say "start timer" to continue.' } : say("The timer is already paused.");
    return { action: "timer-reset", message: `Timer reset to ${step.timer} seconds. Say "start timer" when ready.` };
  }
  return { action: "none", message: "That command is not available here." };
}
