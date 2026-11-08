import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { technicalTermSegments } from '../src/technicalTerms.mjs';
import { getStepSkills, getSkillCards } from '../src/stepSkills.ts';
import { searchLearningTerms } from '../src/learningSearch.ts';

const terms = JSON.parse(readFileSync(new URL('../src/terms.json', import.meta.url), 'utf8'));
const links = text => technicalTermSegments(text, terms).filter(x => x.term).map(x => [x.text, x.term.id]);

test('inline links preserve every amount, character, accent, newline, and punctuation', () => {
  const text = 'Sauté 2 tbsp of diced onion.\nFold in ½ tsp salt; use 15mL, not 30 mL!';
  const before = JSON.stringify(terms);
  assert.equal(technicalTermSegments(text, terms).map(x => x.text).join(''), text);
  assert.deepEqual(links(text), [['Sauté','saute'],['tbsp','tablespoon'],['diced','dice'],['Fold in','fold-mixture'],['½ tsp','half-teaspoon'],['mL','grams-and-ml'],['mL','grams-and-ml']]);
  assert.equal(JSON.stringify(terms), before);
});

test('longest phrases win; mixed-number quantities never become a half-spoon claim', () => {
  assert.deepEqual(links('Use an oven mitt and 1 / 4 teaspoon. Add half a cup.'), [['oven mitt','oven-mitt'],['1 / 4 teaspoon','quarter-teaspoon'],['half a cup','half-cup']]);
  assert.deepEqual(links('Use 1½ tsp.'), [['tsp','teaspoon']]);
});

test('word boundaries reject cooking words inside unrelated words', () => {
  assert.deepEqual(links('bowling, grateful, mincemeat, potluck and kneaders'), []);
  assert.equal(technicalTermSegments('Nothing here.', terms).map(x=>x.text).join(''), 'Nothing here.');
});

test('inflections and accents open the intended lessons and work in Learn search', () => {
  for (const [text,id] of [['shredding','shred'],['shredded','shred'],['dicing','dice'],['minced','mince'],['sauteed','saute'],['sautéing','saute'],['simmering','simmer'],['draining','drain'],['whisking','whisk']]) {
    assert.deepEqual(links(text), [[text,id]]);
    assert.equal(searchLearningTerms(terms,text)[0].id,id,text);
  }
});

test('recipe-specific glossary IDs and definitions survive alias matching', () => {
  const custom = {id:'recipe-help-shredding',title:'Shred',description:'Exact recipe explanation',tip:'Exact tip',visual:'cut'};
  const all = [...terms,custom];
  assert.equal(technicalTermSegments('Shredded carrot',all)[0].term,custom);
  const skills = getStepSkills({id:'s',title:'Prepare',instruction:'Shred the carrot.',visual:'cut',terms:[custom.id]},all);
  assert.equal(skills[0],custom);
  assert.equal(skills.filter(x=>x.title==='Shred').length,1);
});

test('folding a wrap and folding a mixture open different lessons', () => {
  assert.deepEqual(links('Fold the tortilla.'), [['Fold the tortilla','fold']]);
  assert.deepEqual(links('Fold the mixture.'), [['Fold','fold-mixture']]);
});

test('new lessons have unique IDs, preserve sharp/hot helper guidance, and avoid false tool photos', () => {
  assert.equal(new Set(terms.map(x=>x.id)).size,terms.length);
  for (const id of ['shred','dice','mince','saute','boil','simmer'])
    assert.ok(getSkillCards(terms.find(x=>x.id===id)).every(card=>card.helper),id);
  for (const id of ['grater','peeler','whisk','blend'])
    assert.ok(getSkillCards(terms.find(x=>x.id===id)).every(card=>card.photo===false),id);
  const skills = getStepSkills({id:'s',title:'Prepare',instruction:'Mince the garlic, then simmer.',visual:'cut',terms:[]},terms);
  assert.ok(skills.some(x=>x.id==='mince'));
  assert.ok(skills.some(x=>x.id==='simmer'));
});
