const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'../forecaster.html'),'utf8');
const details = html.slice(html.indexOf('const ValidationInformationPanel ='), html.indexOf('const ValidationDetails ='));

test('every validation tab has an explanation in all three languages',()=>{
 const perMode = [...details.matchAll(/sidebar\.([a-z_]+_)\$\{mode\}/g)].map(match=>match[1]).filter(key=>key!=='info_grouping_');
 assert.ok(perMode.includes('info_meaning_'));
 const keys = ['evaluation','distance','planning'].flatMap(mode=>[...new Set(perMode)].map(key=>key+mode));
 // The notes on the columns of the planning table, and its own example.
 keys.push(...['past_forecasts','spread','bias','shift'].flatMap(key=>[`planning_${key}`,`info_planning_${key}`]));
 keys.push(...[...details.matchAll(/t\('sidebar\.(info_planning_[a-z_]+)'\)/g)].map(match=>match[1]));
 for(const key of keys) assert.equal((html.match(new RegExp(`\\n +${key}: "`,'g'))||[]).length,3,key);
});

test('the information button is on every validation tab',()=>{
 assert.ok(html.includes('id={`fc-validation-info-${mode}`}'));
 assert.ok(!html.includes("mode !== 'planning' &&"));
});
