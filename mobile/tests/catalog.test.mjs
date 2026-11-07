import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const recipes=JSON.parse(fs.readFileSync(new URL('../src/recipes.json',import.meta.url),'utf8'));
const terms=JSON.parse(fs.readFileSync(new URL('../src/terms.json',import.meta.url),'utf8'));
const visual=['wash','measure','cup','rinse','mash','mix','spread','fold','cut','heat','serve','gather'];
test('all recipes have complete navigable steps and valid learning references',()=>{assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length);for(const r of recipes){assert.ok(r.ingredients.length>0&&r.tools.length>0&&r.steps.length>=8);assert.equal(new Set(r.steps.map(s=>s.id)).size,r.steps.length);for(const s of r.steps){assert.ok(s.instruction.trim());assert.ok(visual.includes(s.visual),s.visual);for(const id of s.terms)assert.ok(terms.some(t=>t.id===id),id);if(s.timer)assert.ok(s.timer>0&&s.timer<=7200);}}});
test('knife and active hot-oven instructions require a helper gate',()=>{for(const r of recipes)for(const s of r.steps){if(s.visual==='cut'||s.visual==='heat')assert.equal(s.safety?.helper,true,`${r.id}: ${s.id}`);}});
test('measurement help distinguishes cups, teaspoons, and tablespoons',()=>{assert.equal(terms.find(t=>t.id==='cup').visual,'cup');assert.match(terms.find(t=>t.id==='tablespoon').description,/15/);assert.match(terms.find(t=>t.id==='teaspoon').description,/5/);});
