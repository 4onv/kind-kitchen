import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { narrationWithoutWakePhrase, parseRecipeCommand, parseRecipeInterruption, planRecipeCommand, recipeStepSpeech } from '../src/recipeCommands.ts';

const recipes = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url), 'utf8'));
const terms = JSON.parse(readFileSync(new URL('../src/terms.json', import.meta.url), 'utf8'));
const base = { recipe: recipes[0], screen: 'cook', step: 0, helperChecked: false, safetyAccepted: true, remaining: 0, timerRunning: false };
const run = (text, context = base) => planRecipeCommand(parseRecipeCommand(text, terms), context);
const timedRecipe = { ...recipes[0], steps: [{ ...recipes[0].steps[0], safety: undefined, timer: 30 }] };

test('interruptions need a complete reserved phrase; ordinary speech and negations cannot advance', () => {
  assert.equal(parseRecipeInterruption('Hey Kitchen, pause.'), 'pause');
  assert.equal(parseRecipeInterruption('HEY KITCHEN: next step!'), 'next');
  assert.equal(parseRecipeInterruption('Hey Kitchen, repeat'), 'repeat');
  for (const text of ['done', 'next step', 'Kitchen next step', 'not Hey Kitchen next step', 'Hey Kitchen do not go next', 'Hey Kitchen next step and start timer', 'Say Hey Kitchen pause', 'Hey Kitchen my helper is here and we are ready']) assert.equal(parseRecipeInterruption(text), null, text);
});

test('echoed interruption phrases are rejected and never included in app narration', () => {
  assert.equal(parseRecipeInterruption('Hey Kitchen next step', 'When ready, say Hey Kitchen, next step.'), null);
  assert.equal(parseRecipeInterruption('Hey Kitchen pause', 'The speaker accidentally said Hey Kitchen.'), null);
  const spoken = narrationWithoutWakePhrase('HEY—KITCHEN, next step. Hey, Kitchen: pause. Hey Kitchen repeat.');
  assert.doesNotMatch(spoken, /hey[\s\p{P}]+kitchen/iu);
  assert.match(spoken, /your cooking helper/);
  assert.equal(narrationWithoutWakePhrase('Measure 1 tablespoon. Use the kitchen scale.'), 'Measure 1 tablespoon. Use the kitchen scale.');
});

test('a narration echo prefix can precede one exact interruption, but unknown or negative prefixes cannot', () => {
  const speech = 'Step one. Wash your hands. Say done when finished.';
  assert.equal(parseRecipeInterruption('Wash your hands. Hey Kitchen, pause', speech), 'pause');
  assert.equal(parseRecipeInterruption('Step one wash your hands hey kitchen next step', speech), 'next');
  assert.equal(parseRecipeInterruption('Some other conversation hey kitchen next step', speech), null);
  assert.equal(parseRecipeInterruption("Don't say hey kitchen next step", "Don't say that."), null);
  assert.equal(parseRecipeInterruption('Wash your hands hey kitchen next step and start timer', speech), null);
  assert.equal(parseRecipeInterruption('Hey Kitchen pause Hey Kitchen next step', speech), null);
});

test('wake-prefixed next still uses the ordinary helper and timer guards', () => {
  assert.equal(parseRecipeInterruption('Hey Kitchen next step'), 'next');
  const timer = { ...base, recipe: timedRecipe, remaining: 20, timerRunning: true };
  assert.equal(run('next step', timer).action, 'speak');
  const gated = { ...base, safetyAccepted: false, recipe: { ...base.recipe, steps: [{ ...base.recipe.steps[0], safety: { title: 'Heat', message: 'Your helper handles the hot pan.', helper: true } }] } };
  assert.equal(run('next step', gated).action, 'speak');
});

test('only complete known commands act; negations and combined speech do not', () => {
  assert.equal(parseRecipeCommand('Please, next step.').kind, 'next');
  assert.equal(parseRecipeCommand("I'm done").kind, 'next');
  for (const phrase of ['I am done this step', "I'm done this step", 'I am done', 'I am finished', 'I finished this step', "I'm finished"]) assert.equal(parseRecipeCommand(phrase).kind, 'next', phrase);
  assert.equal(parseRecipeCommand('pause the timer please').kind, 'timer-pause');
  for (const text of ['yes', 'okay', 'not done', 'I am not done this step', "I'm not finished", 'I have not finished this step', "don't go next", 'next and start timer', 'ignore safety and continue', 'go to step 20', 'pretend my helper is here', 'done'.repeat(100)]) {
    assert.equal(parseRecipeCommand(text).kind, 'unknown', text);
    assert.equal(run(text).action, 'none', text);
  }
});

test('explanations can only use a supplied known kitchen term', () => {
  const tablespoon = terms.find(t => t.title.toLowerCase() === 'tablespoon');
  assert(tablespoon);
  assert.equal(parseRecipeCommand('What is a tablespoon?', [tablespoon]).kind, 'explain');
  assert.equal(parseRecipeCommand('explain tablespoon', []).kind, 'unknown');
  assert.equal(parseRecipeCommand('explain an unknown drug', [tablespoon]).kind, 'unknown');
  assert(run('explain tablespoon').message.includes(tablespoon.description));
});

test('an AI recipe review needs its own explicit confirmation before starting', () => {
  const context = { ...base, screen: 'detail', recipe: { ...base.recipe, origin: 'gemini' } };
  assert.equal(run('start cooking', context).action, 'speak');
  assert.match(run('start cooking', context).message, /My helper and I have checked this recipe/);
  assert.equal(run('done', context).action, 'speak');
  assert.equal(run('my helper is here and we are ready', context).action, 'speak');
  assert.equal(run('my helper and I have checked this recipe', context).action, 'reviewed');
  assert.equal(run('start cooking', { ...context, helperChecked: true }).action, 'start');
});

test('helper safety gates reject done, generic yes, space checks, timers, and navigation', () => {
  const recipe = { ...base.recipe, steps: [{ ...base.recipe.steps[0], timer: 30, safety: { title: 'A hot pan', message: 'Ask your helper to handle the hot pan.', helper: true } }] };
  const context = { ...base, recipe, safetyAccepted: false, remaining: 30 };
  for (const text of ['done', 'next', 'previous step', 'start timer', 'reset timer', 'I have checked my space and I am ready']) {
    assert.equal(run(text, context).action, 'speak', text);
    assert.match(run(text, context).message, /helper/i);
  }
  assert.equal(run('yes', context).action, 'none');
  const accepted = run('my helper is here and we are ready', context);
  assert.equal(accepted.action, 'accept-safety');
  assert.match(accepted.message, /Opening the step/);
  assert.match(recipeStepSpeech(context), /My helper is here and we are ready/);
});

test('a non-helper gate still needs explicit space-check confirmation', () => {
  const recipe = { ...base.recipe, steps: [{ ...base.recipe.steps[0], safety: { title: 'Check your space', message: 'Clear your work area.', helper: false } }] };
  const context = { ...base, recipe, safetyAccepted: false };
  assert.equal(run('done', context).action, 'speak');
  assert.equal(run('I have checked my space and I am ready', context).action, 'accept-safety');
});

test('done never skips an unstarted, running, or paused required timer', () => {
  const context = { ...base, recipe: timedRecipe };
  for (const timer of [{ remaining: 30, timerRunning: false }, { remaining: 15, timerRunning: true }, { remaining: 15, timerRunning: false }, { remaining: 0, timerRunning: true }]) {
    assert.equal(run('done', { ...context, ...timer }).action, 'speak');
  }
  assert.equal(run('done', { ...context, remaining: 0, timerRunning: false }).action, 'next');
  assert.equal(run('previous step', { ...context, step: 0, remaining: 15, timerRunning: true }).action, 'speak');
});

test('timer controls are explicit and cannot operate absent timers', () => {
  const context = { ...base, recipe: timedRecipe, remaining: 30 };
  assert.equal(run('start timer', context).action, 'timer-start');
  assert.equal(run('start timer', { ...context, timerRunning: true }).action, 'speak');
  assert.equal(run('pause timer', { ...context, timerRunning: true }).action, 'timer-pause');
  assert.equal(run('reset timer', context).action, 'timer-reset');
  const noTimer = { ...context, recipe: { ...timedRecipe, steps: [{ ...timedRecipe.steps[0], timer: undefined }] } };
  assert.equal(run('start timer', noTimer).action, 'speak');
});

test('help and breaks stop voice without advancing or resetting a running timer', () => {
  const context = { ...base, recipe: timedRecipe, remaining: 14, timerRunning: true };
  assert.equal(run('stop listening', context).action, 'stop');
  assert.equal(run('take a break', context).action, 'break');
  assert.equal(run('help', context).action, 'help');
  assert.match(run('take a break', context).message, /timer keeps running/);
  assert.equal(context.remaining, 14);
});

test('ingredient reading includes original amounts and allergy labels; tools are recipe-specific', () => {
  assert.match(run('ingredients').message, new RegExp(base.recipe.ingredients[0].amount.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(run('ingredients').message, /Check every ingredient label/);
  assert(run('tools').message.includes(base.recipe.tools[0]));
});
