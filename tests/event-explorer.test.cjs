// Dependency-free Node regression harness for the actual inline application script.
// DOM/canvas/storage/file/download/speech are test doubles, not a real browser.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
const [markup,tail]=html.split('<script>');
const script=tail.split('</script>')[0];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const event=(extra={})=>({description:'Observed context',category:'Other',time:1,identity:-2,knowledge:3,emotion:4,impact:3,growth:4,learning:5,disruption:2,keywords:['test'],source:'Observed record',confidence:'low',recordDate:'2024-02-29',...extra});
const packed=records=>JSON.stringify({schema:'event-pattern-library-v1',records});
const plain=x=>JSON.parse(JSON.stringify(x));
const libraryKey='eventPatternLibrary',runsKey='eventPatternRuns';

function boot(initial={},settings={}){
 const nodes=new Map(),storage=new Map(Object.entries(initial)),downloads=[],writes=[],alerts=[],scrolls=[],settingsRef={...settings};
 class Node{
  constructor(tag,id,txt=''){this.tagName=tag.toUpperCase();this.id=id;this._text=txt;this.children=[];this.attrs={};this.handlers={};this._value='';this.dataset={};this.className='';this.hidden=false;this.classList={toggle:cls=>this.className=this.className===cls?'':cls};}
  set textContent(v){this._text=String(v);this.children=[]}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
  set value(v){this._value=String(v)}
  get value(){return this._value}
  get options(){return this.children.filter(x=>x.tagName==='OPTION')}
  set innerHTML(v){
   assert(['dimensionInputs','effectInputs','categoryFilter','eventCategory'].includes(this.id),'Unsafe/unexpected HTML sink: '+this.id);
   this.replaceChildren();
   if(this.tagName==='SELECT')for(const m of v.matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)){const o=new Node('option',undefined,m[2]);o.value=m[1]??m[2];this.append(o)}
   else for(const m of v.matchAll(/<(input|output)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const n=new Node(m[1],m[2]);n.value=m[0].match(/\bvalue="([^"]*)"/)?.[1]??'';nodes.set(n.id,n)}
  }
  append(...args){for(const n of args){assert(n instanceof Node);if(this.tagName==='SELECT'&&this.children.length===0)this.value=n.value;this.children.push(n)}}
  replaceChildren(...args){this.children=[];this._text='';if(this.tagName==='SELECT')this.value='';this.append(...args)}
  setAttribute(k,v){this.attrs[k]=String(v)}
  addEventListener(k,f){this.handlers[k]=f}
  click(){if(this.tagName==='A')downloads.push({name:this.download,blob:blobs.get(this.href)});else return this.onclick?.({target:this})??this.handlers.click?.({target:this})}
  change(value){this.value=value;return this.handlers.change?.({target:this})??this.onchange?.({target:this})}
  input(value){this.value=value;return this.handlers.input?.({target:this})??this.oninput?.({target:this})}
  scrollIntoView(){scrolls.push(this.id)}
  getContext(){if(settingsRef.noCanvas)return null;return {clearRect(){},beginPath(){},moveTo:(...a)=>a.forEach(n=>assert(Number.isFinite(n))),lineTo:(...a)=>a.forEach(n=>assert(Number.isFinite(n))),closePath(){},fill(){},stroke(){},fillText(){}}}
 }
 for(const m of markup.matchAll(/<([\w-]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
  const n=new Node(m[1],m[2]);n.value=m[0].match(/\bvalue="([^"]*)"/)?.[1]??'';n.width=+(m[0].match(/\bwidth="([0-9]+)"/)?.[1]||380);n.height=+(m[0].match(/\bheight="([0-9]+)"/)?.[1]||220);n.hidden=/\bhidden\b/.test(m[0]);nodes.set(n.id,n);
 }
 for(const m of markup.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){
  const n=nodes.get(m[1]);for(const o of m[2].matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)){const opt=new Node('option',undefined,o[2]);opt.value=o[1]??o[2];n.append(opt)}
 }
 const nav=[...markup.matchAll(/data-target="([^"]+)"/g)].map(m=>{const n=new Node('button');n.dataset.target=m[1];return n});
 const blobs=new Map();
 const document={getElementById:id=>nodes.get(id)||null,createElement:t=>new Node(t),createTextNode:s=>new Node('#text',undefined,String(s)),body:new Node('body'),querySelectorAll:q=>q==='.mobile-nav [data-target]'?nav:[]};
 const speech=[];
 const ctx=vm.createContext({document,console,TextEncoder,Blob,
  URL:{createObjectURL:b=>{const u='blob:'+blobs.size;blobs.set(u,b);return u},revokeObjectURL(){}},
  localStorage:{getItem:k=>{if(settingsRef.getFailure)throw Error('storage denied');return storage.get(k)??null},setItem:(k,v)=>{if(settingsRef.writeFailure)throw Error('quota');writes.push([k,v]);storage.set(k,v)}},
  setTimeout:()=>0,alert:s=>alerts.push(s),confirm:()=>settingsRef.confirm!==false,
  window:{scrollTo:()=>scrolls.push('top')},SpeechSynthesisUtterance:class{constructor(t){this.text=t}},
  speechSynthesis:{cancel:()=>speech.push('cancel'),speak:u=>{speech.push(u.text);u.onstart?.();u.onend?.()}}
 });
 if(settingsRef.speech)ctx.window.speechSynthesis=ctx.speechSynthesis;
 vm.runInContext(script,ctx,{filename:'index.inline.js'});
 const run=s=>vm.runInContext(s,ctx),el=id=>{assert(nodes.has(id),'Missing '+id);return nodes.get(id)};
 const importText=async(raw,size=Buffer.byteLength(raw))=>{const target=el('importLibraryFile');target.value='file';target.files=[{size,text:async()=>raw}];await target.onchange({target});assert.equal(target.value,'')};
 return {ctx,run,el,storage,writes,downloads,alerts,scrolls,settingsRef,nav,speech,document,importText,
  select:name=>{ctx.testName=name;run('selectEvent(testName)')},custom:()=>plain(run('custom')),runs:()=>plain(run('runs')),
  importRecords:records=>importText(packed(records)),searchNames:()=>el('patternResults').children.map(row=>row.children[0].textContent)};
}
test('inline JS parses; markup/CSS and all 34 built-in definitions are preserved byte-for-byte except two delimiters',()=>{
 new vm.Script(script);
 assert.equal(sha(markup),'11c6d360032f07a05189de998070d1566c58bc52186d7f1c82fb05fad984e642');
 const b=script.slice(script.indexOf('const builtins = {'),script.indexOf('\n// Validation and persistence'));
 assert.equal(sha(b),'061c28fd58824f37ef8e4744fd34bc4d678d39e0ea220dbd2e4879aa87b23f76');
});
test('startup validates and renders 34 built-ins; no writes or alerts',()=>{
 const a=boot();assert.equal(a.run('Object.keys(builtins).length'),34);assert.equal(a.searchNames().length,34);
 assert.equal(a.el('score').textContent,'25');assert.equal(a.run('builtins.Criticism.source'),'Built-in example');assert.equal(a.writes.length,0);assert.equal(a.alerts.length,0);
});
test('score and clamp definitions: 10,000 seeded dimension/effect combinations',()=>{
 const a=boot();let seed=123456789;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32};
 for(let i=0;i<10000;i++){
  const base=[...Array(3)].map(()=>Math.floor(rand()*101)).concat(1+Math.floor(rand()*100));
  const effects=[...Array(4)].map(()=>Math.floor(rand()*101)-50);
  a.ctx.base=base;a.ctx.effects=effects;
  const expected=base.map((v,j)=>Math.max(j===3?1:0,Math.min(100,v+effects[j])));
  assert.deepEqual(plain(a.run('base.map((v,j)=>clamp(v+effects[j],j===3?1:0))')),expected);
  assert.equal(a.run('score(base)'),Math.round(base[0]*base[1]*base[2]/(100*Math.max(1,base[3]))));
 }
 assert.equal(a.run('score([100,100,100,1])'),10000);assert.equal(a.run('score([0,100,100,1])'),0);
});
test('historical objective/similarity definitions and similar controls',()=>{
 const a=boot();a.select('Criticism');
 assert.equal(a.run("objectiveScore(builtins.Criticism,'social-stress')"),14);
 assert.equal(a.run("objectiveScore(builtins.Criticism,'growth')"),9);
 assert.equal(a.run("objectiveScore(builtins.Criticism,'low-disruption')"),14);
 assert.equal(a.run("objectiveScore(builtins.Criticism,'balanced')"),9);
 assert.equal(a.run('similarity(builtins.Criticism,builtins.Criticism)'),100);
 assert.equal(a.el('relatedPatterns').children.length,4);
 a.el('objectiveFilter').change('similar');assert.equal(a.el('referenceWrap').hidden,false);
 a.el('referenceEvent').change('War displacement');assert.equal(a.searchNames()[0],'War displacement');
 a.el('sortFilter').change('similar');assert.equal(a.searchNames()[0],'War displacement');
 a.el('objectiveFilter').change('growth');assert.equal(a.el('referenceWrap').hidden,false);
 a.el('sortFilter').change('growth');assert.equal(a.el('referenceWrap').hidden,true);
});
test('search/filter/sort and selected event keyboard navigation',()=>{
 const a=boot();a.el('patternSearch').input('mentor');assert(a.searchNames().includes('Unexpected mentor'));
 a.el('patternSearch').input('');a.el('categoryFilter').change('Trauma');a.el('impactFilter').change('high');assert(a.searchNames().includes('War displacement'));assert(!a.searchNames().includes('Opportunity'));
 const row=a.el('patternResults').children[0];let prevented=false;row.onkeydown({key:'Enter',preventDefault(){prevented=true}});assert(prevented);assert.equal(a.el('eventName').value,row.children[0].textContent);
 a.el('themeButton').click();assert.equal(a.document.body.className,'dark');a.nav[2].click();a.nav[4].click();assert.deepEqual(a.scrolls,['editorSection','top']);
});
test('create and update custom event; preserve creation/provenance; clear resets state; delete custom only',()=>{
 const a=boot();a.el('eventName').value=' My event ';a.el('eventDescription').value='Original';a.el('eventSource').value='Source';
 a.el('evidenceConfidence').value='medium';a.el('eventDate').value='2024-02-29';a.el('createEventButton').click();
 const created=a.custom()['My event'];assert.equal(created.source,'Source');assert.equal(created.confidence,'medium');assert.equal(created.recordDate,'2024-02-29');assert(created.created);
 a.el('eventName').value='Renamed';a.el('eventDescription').value='Changed';a.el('saveEventButton').click();
 assert(!a.custom()['My event']);assert.equal(a.custom().Renamed.created,created.created);assert.equal(a.custom().Renamed.description,'Changed');
 a.el('clearEditorButton').click();assert.equal(a.run('selected'),'');assert.equal(a.el('impactValue').value,'3');assert.equal(a.el('evidenceConfidence').value,'unassessed');
 a.el('applyEventButton').click();assert.match(a.el('eventEffectResult').textContent,/Type an event/);
 a.select('Criticism');a.el('saveEventButton').click();assert.match(a.el('editorStatus').textContent,/Select a custom/);a.el('deleteEventButton').click();assert.match(a.el('editorStatus').textContent,/Only custom/);
 a.select('Renamed');a.el('deleteEventButton').click();assert.deepEqual(a.custom(),{});
});
test('built-in shadowing, duplicate custom create and accidental rename collisions rejected',async()=>{
 const a=boot();await a.importRecords({Alpha:event(),Beta:event()});
 for(const name of [' criticism ','aLpHa','constructor','__proto__','toString']){
  a.el('eventName').value=name;a.el('createEventButton').click();assert.match(a.el('editorStatus').textContent,/reserved|exists/);
 }
 a.select('Alpha');a.el('eventName').value=' beta ';a.el('saveEventButton').click();assert.match(a.el('editorStatus').textContent,/exists/);
 assert.deepEqual(Object.keys(a.custom()),['Alpha','Beta']);assert.equal(a.writes.length,1);
});
test('valid import, provenance, fractional effects, round-trip export and reload',async()=>{
 const a=boot();const rec=event({time:-2.5,context:'context',action:'response',author:'author',pattern:'pattern',created:'2026-12-19T01:02:03Z',modified:'2026-12-19T01:02:03.123Z'});
 await a.importRecords({'Imported record':rec});assert.match(a.el('editorStatus').textContent,/Imported 1/);assert.deepEqual(a.custom()['Imported record'],rec);
 a.select('Imported record');assert.equal(a.el('effect_time').value,'-2.5');assert.equal(a.el('effect_time').step,'any');
 a.el('saveEventButton').click();const saved=a.custom()['Imported record'];assert.equal(saved.time,-2.5);assert.equal(saved.author,'author');assert.equal(saved.pattern,'pattern');assert.equal(saved.created,rec.created);
 a.el('exportLibraryButton').click();const exported=JSON.parse(await a.downloads[0].blob.text());assert.equal(exported.schema,'event-pattern-library-v1');assert.deepEqual(exported.records,a.custom());
 const b=boot();await b.importText(JSON.stringify(exported));assert.deepEqual(b.custom(),a.custom());
 const c=boot(Object.fromEntries(a.storage));assert.deepEqual(c.custom(),a.custom());
});
test('legacy records/scenarios/plain maps supported without fabricating missing ratings',async()=>{
 const a=boot();
 await a.importText(JSON.stringify({records:{One:event({keywords:' alpha, beta '})}}));assert.deepEqual(a.custom().One.keywords,['alpha','beta']);
 await a.importText(JSON.stringify({version:'1.0',scenarios:{Two:event()}}));assert(a.custom().Two);
 await a.importText(JSON.stringify({Three:event(),records:event()}));assert(a.custom().Three);assert(a.custom().records);
 await a.importText(JSON.stringify({scenarios:{Four:{description:'old',category:'Other',time:0,identity:0,knowledge:0,emotion:0}}}));assert.match(a.el('editorStatus').textContent,/Import rejected/);assert(!a.custom().Four);
});
const bad=[
 ['null',()=> 'null'],['array',()=> '[]'],['bad JSON',()=> '{'],
 ['wrong schema',()=>JSON.stringify({schema:'event-pattern-trajectories-v1',records:{X:event()}})],
 ['ambiguous schema',()=>JSON.stringify({schema:'event-pattern-library-v1',records:{X:event()},scenarios:{Y:event()}})],
 ['ambiguous legacy envelope',()=>JSON.stringify({records:{X:event()},scenarios:{Y:event()}})],
 ['reserved proto',()=> '{"__proto__":'+JSON.stringify(event())+'}'],
 ['constructor',()=>packed({constructor:event()})],['blank name',()=>packed({' ':event()})],
 ['built-in normalized collision',()=>packed({'  TRUST   RUPTURE  ':event()})],
 ['normalized batch duplicate',()=>packed({'Same name':event(),'same   NAME':event()})],
 ['exact duplicate event key',()=> '{"X":'+JSON.stringify(event())+',"X":'+JSON.stringify(event())+'}'],
 ['escaped duplicate event key',()=> '{"X":'+JSON.stringify(event())+',"\\u0058":'+JSON.stringify(event())+'}'],
 ['duplicate field',()=> '{"X":'+JSON.stringify(event()).replace('"time":1','"time":1,"time":2')+'}'],
 ['bad record null',()=>packed({X:null})],['bad record array',()=>packed({X:[]})],
 ['wrong category',()=>packed({X:event({category:'unknown'})})],['wrong description',()=>packed({X:event({description:{}})})],
 ['missing description',()=>packed({X:event({description:undefined})})],['missing effect',()=>packed({X:event({time:undefined})})],
 ['effect string',()=>packed({X:event({time:'4'})})],['effect range',()=>packed({X:event({time:51})})],
 ['effect infinity',()=>packed({X:event()}).replace('"time":1','"time":1e309')],
 ['invalid rating',()=>packed({X:event({impact:0})})],['fractional rating',()=>packed({X:event({growth:3.5})})],
 ['rating markup',()=>packed({X:event({learning:'<img onerror=alert(1)>'})})],
 ['bad keywords',()=>packed({X:event({keywords:[{}]})})],['bad confidence',()=>packed({X:event({confidence:'proven'})})],
 ['invalid calendar date',()=>packed({X:event({recordDate:'2025-02-29'})})],['invalid timestamp',()=>packed({X:event({created:'2025-01-01T24:00:00Z'})})],
 ['spoofed name field',()=>packed({X:event({name:'Spoofed'})})],['spoofed built-in flag',()=>packed({X:event({builtin:true})})],
 ['nested proto field',()=> '{"X":'+JSON.stringify(event()).replace(/}$/,',"__proto__":{"polluted":true}}')+'}'],
 ['excess depth',()=> '{"x":'+'['.repeat(65)+'0'+']'.repeat(65)+'}'],
 ['long name',()=>packed({['a'.repeat(201)]:event()})],['oversize text',()=>packed({X:event({description:'a'.repeat(5001)})})],
 ['too many keywords',()=>packed({X:event({keywords:Array(101).fill('a')})})],
 ['too many records',()=>packed(Object.fromEntries(Array.from({length:1001},(_,i)=>['X'+i,event()])))],
];
for(const [label,make] of bad)test('reject import: '+label,async()=>{
 const a=boot();await a.importRecords({Existing:event()});const old=a.storage.get(libraryKey);
 await a.importText(make());assert.match(a.el('editorStatus').textContent,/Import rejected/);
 assert.equal(a.storage.get(libraryKey),old);assert.equal(a.writes.length,1);assert.deepEqual(Object.keys(a.custom()),['Existing']);assert.equal(a.run('({}).polluted'),undefined);
});
test('import is atomic on mixed records and existing-name collisions; cancel and size limit',async()=>{
 const a=boot();await a.importRecords({Existing:event()});const before=a.storage.get(libraryKey);
 await a.importRecords({Valid:event(),Invalid:event({emotion:51})});assert.match(a.el('editorStatus').textContent,/No records changed/);
 await a.importRecords({Valid:event(),' existing ':event()});assert.match(a.el('editorStatus').textContent,/Duplicate/);
 await a.importText('{}',2*1024*1024+1);assert.match(a.el('editorStatus').textContent,/2 MiB/);
 const input=a.el('importLibraryFile');input.files=[];await input.onchange({target:input});assert.equal(input.value,'');
 assert.equal(a.storage.get(libraryKey),before);assert.equal(a.writes.length,1);
});
test('hostile strings are literal text in search, references, related list, editor and history',async()=>{
 const a=boot();const x='<img src=x onerror=alert(1)>';await a.importRecords({[x]:event({description:x,keywords:[x],source:x,context:x,action:x})});
 assert(a.searchNames().includes(x));a.select(x);assert(a.el('eventDetails').textContent.includes(x));assert.equal(a.el('eventDescription').value,x);
 a.el('objectiveFilter').change('similar');assert(a.el('referenceEvent').options.some(o=>o.textContent===x));
 // Related list uses DOM text as well, even with malicious names. Test selection of an identical-effect record.
 await a.importRecords({Twin:event()});a.select('Twin');assert(a.el('relatedPatterns').textContent.includes(x));
 a.select(x);a.el('recordSelectedButton').click();assert(a.el('historyRecords').textContent.includes(x));assert.equal(a.alerts.length,0);
});
test('preview and selected/editor trajectories preserve expected calculations; history export and reload',async()=>{
 const a=boot();a.select('Criticism');a.el('applyEventButton').click();assert.match(a.el('eventEffectResult').textContent,/40 \/ 45 \/ 52 \/ 70; illustrative response score 13/);
 a.el('recordSelectedButton').click();assert.deepEqual(a.runs()[0].dimensions,[40,45,52,70]);assert.equal(a.runs()[0].score,13);
 a.el('effect_emotion').input(-50);a.el('trajectoryNote').value='Note';a.el('recordRunButton').click();assert.equal(a.runs()[1].dimensions[3],1);assert.equal(a.runs()[1].note,'Note');
 a.el('exportHistoryButton').click();const x=JSON.parse(await a.downloads[0].blob.text());assert.equal(x.schema,'event-pattern-trajectories-v1');assert.deepEqual(x.records,a.runs());
 const b=boot(Object.fromEntries(a.storage));assert.deepEqual(b.runs(),a.runs());b.el('clearHistoryButton').click();assert.deepEqual(b.runs(),[]);
});
test('300-run history cap and chart/table limits',()=>{
 const a=boot();a.select('Criticism');for(let i=0;i<305;i++){a.el('trajectoryNote').value='run '+i;a.el('recordSelectedButton').click()}
 assert.equal(a.runs().length,300);assert.equal(a.runs()[0].note,'run 5');assert.equal(a.runs().at(-1).note,'run 304');
 assert.equal(a.el('historyRecords').children[0].children[1].children.length,25);
});
test('invalid stored JSON and history recover without overwriting; export original raw',async()=>{
 const badL='{broken',badR=JSON.stringify([{event:'X',score:'<img>',dimensions:[1,2,3,4],effects:[0,0,0,0],note:'',at:'2024-01-01T00:00:00Z'}]);
 const a=boot({[libraryKey]:badL,[runsKey]:badR});
 assert.equal(a.searchNames().length,34);assert.match(a.el('editorStatus').textContent,/Original data was not changed/);assert.match(a.el('runResult').textContent,/Original data was not changed/);
 await a.importRecords({New:event()});assert.equal(a.storage.get(libraryKey),badL);a.select('Criticism');a.el('recordSelectedButton').click();assert.equal(a.storage.get(runsKey),badR);
 a.el('exportLibraryButton').click();a.el('exportHistoryButton').click();
 assert.equal(a.downloads[0].name,'recovery-event-pattern-library.json');assert.equal(await a.downloads[0].blob.text(),badL);
 assert.equal(await a.downloads[1].blob.text(),badR);assert.equal(a.writes.length,0);
 a.settingsRef.confirm=false;a.el('clearHistoryButton').click();assert.equal(a.storage.get(runsKey),badR);
 a.settingsRef.confirm=true;a.el('clearHistoryButton').click();assert.equal(a.storage.get(runsKey),'[]');
});
test('storage read denial and write failure do not crash or mutate in-memory state',async()=>{
 const a=boot({}, {getFailure:true});assert.equal(a.searchNames().length,34);await a.importRecords({X:event()});assert.deepEqual(a.custom(),{});
 const b=boot();await b.importRecords({X:event()});const old=b.storage.get(libraryKey);b.settingsRef.writeFailure=true;
 await b.importRecords({Y:event()});assert.equal(b.storage.get(libraryKey),old);assert.deepEqual(Object.keys(b.custom()),['X']);
 b.select('X');b.el('eventName').value='Rename';b.el('saveEventButton').click();assert.deepEqual(Object.keys(b.custom()),['X']);
 b.el('deleteEventButton').click();assert(b.custom().X);b.el('recordSelectedButton').click();assert.equal(b.runs().length,0);assert.match(b.el('runResult').textContent,/Could not save/);
});
test('no canvas context and no speech support are nonfatal; narration handler uses text',()=>{
 const a=boot({}, {noCanvas:true});assert.equal(a.el('score').textContent,'25');a.el('speakInputButton').click();assert.match(a.el('speechStatus').textContent,/unavailable/);
 const b=boot({}, {speech:true});b.select('Criticism');b.el('narrateEventButton').click();assert(b.speech.includes(b.el('eventDescription').value));assert.match(b.el('speechStatus').textContent,/finished/);
});
test('wrapper metadata is validated and extra fields are not silently discarded',async()=>{
 const a=boot();
 await a.importText(JSON.stringify({schema:123,records:{X:event()}}));assert.match(a.el('editorStatus').textContent,/Unsupported library schema/);
 await a.importText(JSON.stringify({records:{X:event()},extra:event()}));assert.match(a.el('editorStatus').textContent,/Unsupported library envelope field/);
 await a.importText(JSON.stringify({scenarios:{X:event()},scenarioCount:2}));assert.match(a.el('editorStatus').textContent,/Scenario count/);
 await a.importText(JSON.stringify({version:'1.0',application:'Response Space Explorer',exported:'2026-12-19T01:00:00Z',scenarioCount:1,scenarios:{X:event()}}));assert(a.custom().X);
});
test('editing a record with unknown creation date does not invent a historical timestamp',async()=>{
 const a=boot();await a.importRecords({X:event()});a.select('X');a.el('saveEventButton').click();
 assert(!Object.hasOwn(a.custom().X,'created'));assert(a.custom().X.modified);
});
test('portable export stays within size limit even when pretty output exceeds it',async()=>{
 const a=boot();
 const record=event({description:'a'.repeat(4900)}),records=Object.fromEntries(Array.from({length:398},(_,i)=>['Long '+i,record]));
 const raw=packed(records);assert(Buffer.byteLength(raw)<2*1024*1024);assert(Buffer.byteLength(JSON.stringify(JSON.parse(raw),null,2))>2*1024*1024);
 await a.importText(raw);assert.equal(Object.keys(a.custom()).length,398);a.el('exportLibraryButton').click();const recovered=await a.downloads[0].blob.text();
 assert(Buffer.byteLength(recovered)<=2*1024*1024);assert.deepEqual(JSON.parse(recovered).records,a.custom());
});
