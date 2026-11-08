import test from 'node:test';
import assert from 'node:assert/strict';
import { findRecipePhoto as lookup, plainPhotoCredit, recipePhotoSearchTitle, recipePhotoSearchTitles, recipePhotoCandidateScore } from './recipe-photo.mjs';
import { getReusableRecipe } from './recipe-library.mjs';
const findRecipePhoto = (recipe, options) => lookup(recipe, { onDiagnostic:()=>{}, ...options });

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const recipe = { title:'Easy cheese pizza', ingredients:[{name:'Cheese'},{name:'Tomato'}] };
const page = (overrides={}) => ({ title:'File:Cheese pizza.png', index:1, imageinfo:[{ mime:'image/png', size:png.length, thumburl:'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Cheese_pizza.png/640px-Cheese_pizza.png', extmetadata:{ Artist:{value:'<a href="https://example.com">Jane &amp; John</a>'}, LicenseShortName:{value:'CC BY-SA 4.0'}, LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'}, ImageDescription:{value:'Cheese pizza'}, ...overrides } }] });
const mock = pages => async url => url.startsWith('https://commons.wikimedia.org/w/api.php?') ? Response.json({query:{pages}}) : new Response(png,{headers:{'content-type':'image/png'}});

test('query preserves dish modifiers and only removes difficulty/presentation words', () => {
  assert.equal(recipePhotoSearchTitle(recipe),'cheese pizza');
  assert.equal(recipePhotoSearchTitle({title:'Easy oven baked sweet potato fries'}),'oven baked sweet potato fries');
  assert.equal(recipePhotoSearchTitle({title:'Fries'}),'french fries');
  assert.deepEqual(recipePhotoSearchTitles(getReusableRecipe('fries').recipe),['oven fries','french fries']);
  assert.deepEqual(recipePhotoSearchTitles({title:'Easy oven baked sweet potato fries'}),['oven baked sweet potato fries','sweet potato fries']);
  assert.deepEqual(recipePhotoSearchTitles({title:'Baked pineapple cheese pizza'}),['baked pineapple cheese pizza']);
  assert.equal(recipePhotoSearchTitle({title:'Tacos with ready-to-eat chicken'}),'tacos with chicken');
  assert.equal(recipePhotoSearchTitle({title:'Easy Egg Fried Rice with Pre-cooked Egg'}),'egg fried rice');
  assert.equal(recipePhotoSearchTitle({title:'Easy Potato Salad with Canned Potatoes'}),'potato salad');
  assert.equal(recipePhotoSearchTitle({title:'Easy Potato Salad with Canned Potatoes and Bacon'}),'potato salad with canned potatoes and bacon');
  assert.equal(recipePhotoSearchTitle({title:'Easy Egg Fried Rice with Pre-cooked Egg and Chicken'}),'egg fried rice with egg and chicken');
});

test('actual reusable fries guide tries its oven method first, then a labelled finished-dish reference',async()=>{
  const fries=getReusableRecipe('fries').recipe,queries=[];
  const p=page();p.title='File:French fries.png';p.imageinfo[0].extmetadata.ImageDescription.value='French fries';
  const result=await findRecipePhoto(fries,{fetchImpl:async url=>{
    if(url.includes('/w/api.php?')){const params=new URL(url).searchParams;const query=params.get('gsrsearch');queries.push(query||params.get('titles'));return Response.json({query:{pages:!query||query.includes('oven fries')?[]:[p]}});}
    return new Response(png,{headers:{'content-type':'image/png'}});
  }});
  assert.equal(queries.length,3);assert.equal(queries[0],'File:French fries with salt.jpg');assert.match(queries[1],/oven fries/);assert.match(queries[2],/french fries/);assert.equal(result.generated,false);
});

test('three visually reviewed references are requested by exact file title with current licensing',async()=>{
  for(const [recipe,file] of [[getReusableRecipe('fries').recipe,'File:French fries with salt.jpg'],[{title:'Easy potato salad'},'File:Potato Salad.jpg'],[{title:'Egg fried rice'},'File:"Egg Fried Rice".jpg'],[{title:'Easy Egg Fried Rice with Pre-cooked Egg'},'File:"Egg Fried Rice".jpg'],[{title:'Easy Potato Salad with Canned Potatoes'},'File:Potato Salad.jpg']]) {
    const p=page();p.title=file;p.imageinfo[0].extmetadata.ImageDescription.value=file;
    let calls=0;
    const result=await findRecipePhoto(recipe,{fetchImpl:async url=>{
      calls++;
      if(calls===1){const params=new URL(url).searchParams;assert.equal(params.get('titles'),file);assert.equal(params.has('generator'),false);assert.match(params.get('iiprop'),/extmetadata/);return Response.json({query:{pages:[p]}});}
      return new Response(png,{headers:{'content-type':'image/png'}});
    }});
    assert.equal(calls,2);assert.equal(decodeURIComponent(new URL(result.sourceUrl).pathname),`/wiki/${file.replace(/ /g,'_')}`);
  }
});

test('reviewed references are never borrowed for different toppings or potato types',async()=>{
  for(const title of ['Sweet potato fries','Cheese french fries','Potato salad with bacon','Chicken egg fried rice','Easy Potato Salad with Canned Potatoes and Bacon','Easy Egg Fried Rice with Pre-cooked Egg and Chicken']) {
    await assert.rejects(findRecipePhoto({title},{fetchImpl:async url=>{
      const params=new URL(url).searchParams;assert.equal(params.has('titles'),false);return Response.json({batchcomplete:true});
    }}),{code:'RECIPE_PHOTO_UNAVAILABLE'});
  }
});

test('mixed meals and collages are rejected despite matching the requested dish words',()=>{
  for(const extra of ['momos','sausage','burger','milkshake','dumplings','noodles','food collage','buffet','meal combo']) {
    const p=page();p.title=`File:French fries,${extra}.jpg`;p.imageinfo[0].extmetadata.ImageDescription.value='French fries';
    assert.equal(recipePhotoCandidateScore(p,{title:'French fries'}),-1,extra);
  }
  const p=page();p.title='File:French fries.jpg';p.imageinfo[0].extmetadata.ImageDescription.value='French fries served beside momos.';
  assert.equal(recipePhotoCandidateScore(p,{title:'French fries'}),-1);
});
test('strict matches reject another pizza, wrong ingredients, people, generated images and unrelated substrings', () => {
  assert.ok(recipePhotoCandidateScore(page(),recipe)>0);
  for (const title of ['File:Pineapple pizza.png','File:Cheese and pineapple pizza.png','File:Cheesecake pizza.png']) {
    const p=page();p.title=title; assert.equal(recipePhotoCandidateScore(p,recipe),-1,title);
  }
  const person=page();person.title='File:Archibald Fries.png';
  assert.equal(recipePhotoCandidateScore(person,{title:'Fries'}),-1);
  assert.equal(recipePhotoCandidateScore(page({Categories:{value:'AI-generated images'}}),recipe),-1);
});
test('approved Commons photo retains exact bytes and plain attribution without any API credential', async () => {
  let calls=0;
  const result=await findRecipePhoto(recipe,{fetchImpl:async(url,options)=>{
    calls++; assert.equal(options.redirect,'manual'); assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.headers.Authorization,undefined);
    if(calls===1) assert.match(new URL(url).searchParams.get('gsrsearch'),/intitle:"cheese pizza"/);
    return mock([page()])(url);
  }});
  assert.deepEqual(Buffer.from(result.bytes),png);
  assert.equal(result.generated,false);assert.equal(result.provider,'commons');assert.equal(result.creator,'Jane & John');
  assert.equal(result.license,'CC BY-SA 4.0');assert.match(result.sourceUrl,/commons.wikimedia.org\/wiki\/File/);
  assert.equal(calls,2);
});
test('licenses must be approved, complete and internally consistent', async () => {
  for(const change of [{LicenseShortName:{value:'All rights reserved'}},{LicenseShortName:{value:'CC BY-NC 4.0'}},{LicenseUrl:{value:'https://creativecommons.org/licenses/by-nc/4.0/'}},{Artist:{value:''}},{Restrictions:{value:'Personality rights'}}])
    await assert.rejects(findRecipePhoto(recipe,{fetchImpl:mock([page(change)])}),{code:'RECIPE_PHOTO_UNAVAILABLE'});
  for(const license of ['CC0','Public domain']) {
    const result=await findRecipePhoto(recipe,{fetchImpl:mock([page({LicenseShortName:{value:license},LicenseUrl:{value:''}})])});
    assert.match(result.licenseUrl,/creativecommons.org\/publicdomain/);
  }
});
test('untrusted download hosts, credentials, ports, SVG and redirects are never fetched', async () => {
  for(const url of ['https://evil.test/a.png','https://upload.wikimedia.org.evil.test/a.png','https://user@upload.wikimedia.org/wikipedia/commons/a.png','https://upload.wikimedia.org:444/wikipedia/commons/a.png','http://upload.wikimedia.org/wikipedia/commons/a.png','https://upload.wikimedia.org/wikipedia/commons/a.svg']) {
    const p=page();p.imageinfo[0].thumburl=url;let calls=0;
    await assert.rejects(findRecipePhoto(recipe,{fetchImpl:async()=>{calls++;return Response.json({query:{pages:[p]}});}}),{code:'RECIPE_PHOTO_UNAVAILABLE'});
    assert.equal(calls,1,url);
  }
});
test('HTML or oversized image bytes cannot be stored as a photo', async () => {
  for(const response of [new Response('<html>bad</html>',{headers:{'content-type':'image/png'}}),new Response(png,{headers:{'content-type':'image/png','content-length':String(2*1024*1024+1)}})]) {
    await assert.rejects(findRecipePhoto(recipe,{fetchImpl:async url=>url.includes('/w/api.php?')?Response.json({query:{pages:[page()]}}):response}),{code:'RECIPE_PHOTO_UPSTREAM',status:503,retryAfter:60});
  }
});
test('total timeout and caller cancellation also stop providers ignoring AbortSignal', async () => {
  await assert.rejects(findRecipePhoto(recipe,{fetchImpl:()=>new Promise(()=>{}),timeoutMs:15}),{code:'RECIPE_IMAGE_TIMEOUT'});
  const controller=new AbortController();controller.abort();let calls=0;
  await assert.rejects(findRecipePhoto(recipe,{signal:controller.signal,fetchImpl:async()=>{calls++;}}),{code:'RECIPE_IMAGE_CANCELLED'});
  assert.equal(calls,0);
});
test('credits remove scripts, tags, entities and controls before display', () => {
  assert.equal(plainPhotoCredit('<script>bad()</script><b>Sam</b> &amp; &#x4a;oe\n'),'Sam & Joe');
  assert.equal(plainPhotoCredit('x'.repeat(500)).length,300);
});

test('upstream blocks and invalid API bodies are temporary failures with private bounded diagnostics',async()=>{
  for(const response of [new Response('private provider body',{status:403}),new Response('private provider body',{status:429}),new Response('private provider body',{status:500}),new Response('<html>blocked</html>'),Response.json({error:{code:'sensitive-error-provider-message'}})]) {
    const logs=[];
    await assert.rejects(findRecipePhoto(recipe,{onDiagnostic:log=>logs.push(log),fetchImpl:async(url,options)=>{
      assert.match(options.headers['User-Agent'],/https:\/\/kind-kitchen-communihacks\./);
      assert.match(options.headers['Api-User-Agent'],/KindKitchen/);
      return response;
    }}),{code:'RECIPE_PHOTO_UPSTREAM',status:503,retryAfter:60});
    assert.ok(logs.length>=1&&logs.length<=4);
    assert.ok(logs.every(log=>['search','search_body'].includes(log.stage)));
    const text=JSON.stringify(logs);assert.doesNotMatch(text,/cheese|pizza|https:|private|sensitive|<html>/i);
    assert.ok(logs.every(log=>Object.keys(log).every(key=>['stage','code','status','searches','pages','matches','licensed','downloads'].includes(key))));
  }
});

test('raster-host failures remain temporary while a successful empty search is a real no-match',async()=>{
  const logs=[];
  await assert.rejects(findRecipePhoto(recipe,{onDiagnostic:log=>logs.push(log),fetchImpl:async url=>url.includes('/w/api.php?')?Response.json({query:{pages:[page()]}}):new Response('blocked',{status:403})}),{status:503,code:'RECIPE_PHOTO_UPSTREAM'});
  assert.deepEqual(logs[0],{stage:'image',code:'HTTP_ERROR',status:403,searches:1,pages:1,matches:1,licensed:1,downloads:1});
  await assert.rejects(findRecipePhoto(recipe,{fetchImpl:async()=>Response.json({batchcomplete:true})}),{status:404,code:'RECIPE_PHOTO_UNAVAILABLE'});
  const success=[];await findRecipePhoto(recipe,{onDiagnostic:log=>success.push(log),fetchImpl:mock([page()])});assert.deepEqual(success,[]);
});
