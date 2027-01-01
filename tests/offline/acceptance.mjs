// Real production build and canonical worker, with a small independent Hub
// contract fixture. For local integration, HELL_HUB_SITE may point to an
// actual versioned Hub shell built with a temporary Hell Descent allowlist.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,extname,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const root=resolve('dist'),hubSite=process.env.HELL_HUB_SITE?resolve(process.env.HELL_HUB_SITE):null;
const manifest=JSON.parse(await readFile(resolve(root,'offline-manifest.json'),'utf8'));
const config=JSON.parse(await readFile(resolve(root,'hub.config.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex'),id='hell-descent',profile='a1'.repeat(16);
const META='switch-hub-offline-meta-v1',prefix='switch-hub-offline-v1:'+id+':';
const key=p=>'switch-hub-save-v1:'+p+':hell-descent:save';
const type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.wav':'audio/wav','.mid':'audio/midi','.woff2':'font/woff2','.adoc':'text/plain'};
async function allFiles(dir){return (await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?allFiles(resolve(dir,e.name)):resolve(dir,e.name)))).flat()}
const files=(await allFiles(root)).map(p=>relative(root,p).split('\\').join('/')).sort();
const excluded=['icons/cover.webp','icons/preview.jpg','offline-manifest.json','offline-worker.js'];
assert.deepEqual(manifest.files.map(f=>f.path),files.filter(f=>!excluded.includes(f)));
assert.equal(manifest.schemaVersion,1);assert.equal(manifest.gameId,id);assert.equal(manifest.entry,'index.html');
assert.equal(manifest.version,sha(JSON.stringify(manifest.files)));
assert.equal(manifest.totalBytes,manifest.files.reduce((n,f)=>n+f.bytes,0));
for(const f of manifest.files){const bytes=await readFile(resolve(root,f.path));assert.equal(bytes.length,f.bytes);assert.equal(sha(bytes),f.sha256)}
assert.deepEqual(await readFile(resolve(root,'offline-worker.js')),await readFile('offline-worker.js'));
assert.ok(manifest.files.some(f=>/^assets\/index-.*\.js$/.test(f.path)));
assert.ok(manifest.files.some(f=>/^assets\/index-.*\.css$/.test(f.path)));
assert.ok(manifest.files.some(f=>f.path.endsWith('CREDITS-MUSIC')));
let origin,disconnect=false,network=[];
const fixtureHost=`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%}iframe{width:100%;height:95%;border:0}</style>
<button id="launch">Play offline</button><iframe title="Game" id="game"></iframe><script>
const game=document.querySelector('#game'),BASE='/doom/',META='${META}',PROFILE='${profile}';
const settings={'narbe-scan-settings':{autoScan:new URLSearchParams(location.search).get('mode')==='one',scanInterval:1000,inputSensitivity:50,spaceBrake:true,waitForSpeech:true,parking:'off',loopsBeforeParking:2},
'narbe-voice-settings':{ttsEnabled:false,voiceName:'Cloud',voiceIndex:0,rate:1,pitch:1,volume:1},
'switch-hub-display-settings':{highContrast:false,largeText:false,reducedMotion:true,highlight:'yellow'}};
window.exits=0;window.bridgeCalls=0;
window.SwitchHubSpeech={version:1,cancel(){},speak(){bridgeCalls++;return true}};
function update(type){game.contentWindow.postMessage({type:type+'-changed',settings:settings[type]},location.origin)}
window.setVoice=value=>{settings['narbe-voice-settings'].ttsEnabled=value;update('narbe-voice-settings')};
addEventListener('message',e=>{if(e.source!==game.contentWindow||e.origin!==location.origin)return;if(e.data.action==='closeApp'){exits++;game.src='about:blank';return}
 const type=(e.data.type||'').replace(/-request$/,'');if(settings[type])update(type)});
game.onload=()=>Object.keys(settings).forEach(update);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
async function active(reg){if(reg.active)return;await new Promise((ok,no)=>{const w=reg.installing||reg.waiting;if(!w)return no(Error('worker missing'));w.addEventListener('statechange',()=>{if(w.state==='activated')ok();if(w.state==='redundant')no(Error('worker failed'))})})}
async function download(){
 const m=await(await fetch(BASE+'offline-manifest.json',{cache:'no-store'})).json();
 if(m.gameId!=='hell-descent'||await sha(new TextEncoder().encode(JSON.stringify(m.files)))!==m.version)throw Error('manifest');
 const cacheName='${prefix}'+m.version,c=await caches.open(cacheName);let next=0,total=0;
 const worker=async()=>{while(next<m.files.length){const f=m.files[next++],url=new URL(BASE+f.path,location.origin),r=await fetch(url,{cache:'no-store'}),b=await r.clone().arrayBuffer();if(!r.ok||b.byteLength!==f.bytes||await sha(b)!==f.sha256)throw Error('file '+f.path);total+=b.byteLength;await c.put(url,r)}};
 await Promise.all(Array.from({length:4},worker));if(total!==m.totalBytes)throw Error('size');
 const ptr={...m,cacheName,game:await(await fetch(BASE+'hub.config.json')).json()};await active(await navigator.serviceWorker.register(BASE+'offline-worker.js',{scope:BASE}));
 await(await caches.open(META)).put(BASE+'offline-installed.json',new Response(JSON.stringify(ptr)));
 await active(await navigator.serviceWorker.register('/switch/fixture-worker.js',{scope:'/switch/'}));return ptr
}
async function launch(pin){const p=await(await caches.match(BASE+'offline-installed.json',{cacheName:META})).json();game.src=BASE+'index.html?hubOffline=1&hubOfflineVersion='+(pin||p.version)+'&hubProfile='+PROFILE}
document.querySelector('#launch').onclick=()=>launch()
</script>`;
const fixtureWorker=`self.addEventListener('install',e=>e.waitUntil((async()=>{let c=await caches.open('test-shell');for(let mode of ['one','two'])await c.add('/switch/?mode='+mode);await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith((async()=>await(await caches.open('test-shell')).match(e.request)||fetch(e.request))())});`;
let publicEntries;
if(hubSite){({publicEntries}=await import(pathToFileURL(resolve(hubSite,'../catalogue.js')).href))}
const discovery=[{id,path:'/doom/'}];
function snapshot(){return {schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:null,manifests:publicEntries(discovery,null,origin).map(e=>e.id===id?{id,manifest:e.manifest,status:200,raw:config}:{id:e.id,manifest:e.manifest,status:404})}}
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;network.push(p);
 if(disconnect){req.socket.destroy();return}
 const send=(format,body,status=200)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':format,'Cache-Control':'no-store'});res.end(body)}};
 try{
  if(!hubSite&&p==='/switch/')return send(type['.html'],fixtureHost);
  if(!hubSite&&p==='/switch/fixture-worker.js')return send(type['.js'],fixtureWorker);
  if(hubSite&&p==='/switch/catalogue-snapshot.json')return send(type['.json'],JSON.stringify(snapshot()));
  if(hubSite&&p==='/switch/catalogue-index.json')return send(type['.json'],JSON.stringify(discovery));
  if(hubSite&&p==='/switch/cover-index.json')return send(type['.json'],JSON.stringify({schemaVersion:1,covers:[]}));
  const base=p.startsWith('/doom/')?root:hubSite&&p.startsWith('/switch/')?hubSite:null;
  if(base){const f=resolve(base,p.replace(/^\/(doom|switch)\//,'')||'index.html');if(!f.startsWith(base+'/'))throw Error('path');return send(type[extname(f)]||'application/octet-stream',await readFile(f))}
 }catch{/* missing file */}
 send('text/plain','Not found',404)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({...(process.env.CHECK_BROWSER?{executablePath:process.env.CHECK_BROWSER}:{}),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const pointer=p=>p.evaluate(async ({root,META})=>{const r=await caches.match(root+'offline-installed.json',{cacheName:META});return r?await r.json():null},{root:origin+'/doom/',META});
const gameFrame=async p=>{
 const g=p.frameLocator('#game');await g.getByRole('button',{name:/^(New game|Continue)$/}).first().waitFor({timeout:30000});
 const src=new URL(await p.locator('#game').getAttribute('src'),origin);
 assert.equal(src.searchParams.get('hubOffline'),'1');assert.equal(src.searchParams.get('hubOfflineVersion'),manifest.version);
 const player=src.searchParams.get('hubProfile');assert.match(player,/^[a-f0-9]{32}$/);
 return {g,player,frame:await p.locator('#game').elementHandle().then(e=>e.contentFrame())};
};
const saved=(p,player)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(player));
async function hubChoose(p,label,auto){
 const target=p.locator('button:visible').filter({has:p.locator('strong').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')})});
 await target.waitFor({timeout:35000});
 if(auto)await p.waitForFunction(text=>document.querySelector('.scanned strong')?.textContent===text,label,{timeout:35000});
 else for(let n=0;n<35&&!await target.evaluate(b=>b.classList.contains('scanned'));n++){await p.keyboard.press('Space');await p.waitForTimeout(100)}
 assert.ok(await target.evaluate(b=>b.classList.contains('scanned')),label);
 await p.keyboard.press('Enter');await p.waitForTimeout(150);
}
async function openCard(p,auto){await p.locator('#menu [data-game=hell-descent]').waitFor({timeout:35000});await hubChoose(p,'Hell Descent',auto)}
async function pick(p,g,label,auto){
 const expected=label instanceof RegExp?label:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$');
 const match=async()=>expected.test(await g.locator('#choices .scanned').first().textContent({timeout:100}).catch(()=>'')||'');
 if(auto)for(let n=0;n<32&&!await match();n++)await p.waitForTimeout(150);
 else for(let n=0;n<25&&!await match();n++){await p.keyboard.press('Space');await p.waitForTimeout(105)}
 if(!await match()&&auto)await g.locator('#choices .scanned').filter({hasText:expected}).waitFor({timeout:25000});
 assert.ok(await match(),label+': '+await g.locator('#choices').innerText());
 await p.keyboard.press('Enter');await p.waitForTimeout(175);console.log('Game switch',String(label));
}
async function play(p,g,player,auto){
 const select=x=>pick(p,g,x,auto);
 await select('New game');await select('Story');await select('Continue');
 assert.equal((await saved(p,player)).level,'intake');
 const before=await saved(p,player);await select('Forward');let s=await saved(p,player);assert.ok(s.turn>before.turn&&s.player.x>before.player.x);
 await select('Turn right');await select('Forward');await select('Turn left');s=await saved(p,player);
 assert.equal(s.player.x,3);assert.equal(s.player.y,2);assert.equal(s.player.facing,'east');
 await select('Open door');s=await saved(p,player);assert.ok(s.worlds.intake.opened.includes(2*21+4));const ammo=s.player.ammo.bullets;
 const actions=await g.locator('#choices button').allTextContents();
 console.log('Door open, actions',actions);
 const attack=actions.find(x=>/^(Attack|Shoot)/.test(x));
 if(!attack){await select('Forward');}
 const available=await g.locator('#choices button').allTextContents();
 const command=available.find(x=>/^(Attack|Shoot)/.test(x));assert.ok(command,available);
 await select(command);
 if(command.endsWith('…')){const candidates=await g.locator('#choices button').allTextContents();const target=candidates.find(x=>/Husk|Drum/i.test(x));assert.ok(target,candidates);await select(target)}
 s=await saved(p,player);assert.ok(s.player.ammo.bullets<ammo,'Real combat consumed ammunition');
 return s;
}
try{
 for(const auto of process.env.HELL_TEST_MODE==="two"?[false]:process.env.HELL_TEST_MODE==="one"?[true]:[false,true]){
  disconnect=false;network=[];
  const context=await browser.newContext({viewport:auto?{width:390,height:844}:{width:1280,height:720},reducedMotion:'reduce'});
  // Mock only speech output, not selector, game state or network. The mock
  // distinguishes local and remote choices and never produces audible audio.
  await context.addInitScript(auto=>{
   if(location.pathname.startsWith('/switch/')){
    localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
    if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:auto,ttsEnabled:false,voiceName:'Cloud',scanInterval:1000,waitForSpeech:true,parking:'off',reducedMotion:true}));
   }
   window.voices=[{name:'Cloud',lang:'en-GB',localService:false},{name:'Local',lang:'en-GB',localService:true}];window.spoken=[];
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>window.voices,addEventListener(){},removeEventListener(){},cancel(){},speak(u){window.spoken.push({text:u.text,voice:u.voice?.name});if(window.speechMode!=="silent")queueMicrotask(()=>{u.onstart?.();u.onend?.()})}}});
  },auto);
  if(auto)await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return /webgl/i.test(kind)?null:original.call(this,kind,...args)}});
  const entry=origin+'/switch/?'+(hubSite?'view=library':'mode='+(auto?'one':'two'));
  let p=await context.newPage();await p.goto(entry);
  if(hubSite){
   await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   await openCard(p,auto);await hubChoose(p,'Offline options',auto);await hubChoose(p,'Download for offline play',auto);
   await p.locator('#offline-title').filter({hasText:'Confirm offline download'}).waitFor();
   assert.equal(await pointer(p),null);await hubChoose(p,'Confirm download',auto);
   await p.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor({timeout:120000});
  } else await p.evaluate('download()');
  const ptr=await pointer(p);assert.equal(ptr.version,manifest.version);assert.equal(ptr.totalBytes,manifest.totalBytes);
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith(':hell-descent:save')).length),0);
  assert.equal(await p.evaluate(async name=>(await(await caches.open(name)).keys()).length,ptr.cacheName),manifest.files.length);
  // No prior game launch, no open game client; disconnect the actual HTTP host too.
  await p.close();disconnect=true;await context.setOffline(true);p=await context.newPage();const errors=[],failed=[],responses=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().startsWith(origin+'/doom/')){responses.push(r);if(r.status()>=400)failed.push(r.url())}});
  await p.goto(entry);if(hubSite){await openCard(p,auto);await hubChoose(p,'Play offline',auto)}else await p.locator('#launch').click();
  let journey=await gameFrame(p),{g,player,frame}=journey;
  assert.ok(responses.some(r=>r.fromServiceWorker()&&r.url().includes('/doom/index.html?')));
  await frame.locator('body').evaluate(()=>window.focus());
  const checkpoint=await play(p,g,player,auto);
  if(auto)assert.ok(await g.locator('#map').isVisible(),'Canvas fallback playable');
  else assert.ok(await g.locator('#viewport canvas').isVisible(),'WebGL scene playable');
  assert.deepEqual(failed,[],'No missed runtime resources during play');
  if(!hubSite){
   // Exercise actual game Settings while the fixture pretends the selected Hub
   // voice is remote. Offline game must use native local voice, not the bridge.
   await p.evaluate('setVoice(true)');await pick(p,g,'Menu',auto);await pick(p,g,'Settings',auto);await pick(p,g,'Speech',auto);
   await pick(p,g,'Test voice',auto);
   assert.ok(await frame.evaluate(()=>window.spoken.some(s=>s.text==='A Husk is two tiles ahead.'&&s.voice==='Local')));
   assert.equal(await p.evaluate('bridgeCalls'),0);
   assert.equal(await p.evaluate("settings['narbe-voice-settings'].voiceName"),'Cloud');
   if(!auto){
    await frame.evaluate(()=>window.speechMode='silent');
    await pick(p,g,'Test voice',auto);
    await frame.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Offline speech unavailable')&&document.querySelector('#announcement').textContent==='A Husk is two tiles ahead.',null,{timeout:2500});
    await frame.evaluate(()=>window.speechMode='success');
   }
   await frame.evaluate(()=>{window.voices=window.voices.filter(v=>!v.localService);window.spoken=[]});
   await pick(p,g,'Test voice',auto);
   await g.locator('#hint').filter({hasText:'Offline speech unavailable'}).waitFor();
   assert.equal(await frame.evaluate(()=>window.spoken.length),0);assert.equal(await p.evaluate('bridgeCalls'),0);
   assert.equal(await p.evaluate("settings['narbe-voice-settings'].voiceName"),'Cloud');
   if(auto)await frame.waitForFunction(()=>document.querySelector('#choices .scanned')?.textContent!=='Test voice',null,{timeout:2500});
   await p.evaluate('setVoice(false)');await pick(p,g,'Back',auto);await pick(p,g,'Back',auto);
  } else await pick(p,g,'Menu',auto);
  await pick(p,g,'Exit to hub',auto);
  if(hubSite)await p.locator('#menu [data-game=hell-descent].scanned').waitFor();
  else await p.waitForFunction(()=>window.exits===1);
  assert.deepEqual(await saved(p,player),checkpoint);
  await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(entry);
  if(hubSite){await openCard(p,auto);await hubChoose(p,'Play offline',auto)}else await p.locator('#launch').click();
  journey=await gameFrame(p);assert.equal(journey.player,player);({g,frame}=journey);await frame.locator('body').evaluate(()=>window.focus());
  await pick(p,g,'Continue',auto);assert.deepEqual(await saved(p,player),checkpoint);
  await pick(p,g,'Menu',auto);await pick(p,g,'Exit to hub',auto);
  if(hubSite)await p.locator('#menu [data-game=hell-descent].scanned').waitFor();
  else await p.waitForFunction(()=>window.exits===1);
  assert.deepEqual(errors,[]);
  if(!hubSite){
   // Wrong version and missing runtime never silently fall back to network.
   await p.evaluate("launch('0'.repeat(64))");await p.waitForFunction(()=>document.querySelector('#game').contentDocument?.body.innerText.includes('downloaded game is incomplete'));
   await p.evaluate(async name=>(await caches.open(name)).delete(location.origin+'/doom/index.html'),ptr.cacheName);
   await p.evaluate('launch()');await p.waitForFunction(version=>document.querySelector('#game').contentWindow?.location.search.includes(version)&&document.querySelector('#game').contentDocument?.body.innerText.includes('downloaded game is incomplete'),manifest.version);
   // Even with an incomplete installed snapshot, unpinned online navigation
   // must use the network's normal release, not the cached game.
   disconnect=false;await context.setOffline(false);const direct=await context.newPage();
   const response=await direct.goto(origin+'/doom/');assert.equal(response.status(),200);assert.equal(response.fromServiceWorker(),false);
   await direct.getByRole('button',{name:'New game'}).waitFor();assert.equal(await direct.getByRole('button',{name:'Continue',exact:true}).count(),0);await direct.close();
  }
  assert.deepEqual(await saved(p,player),checkpoint);await context.close();
  console.log('PASS',hubSite?'actual Hub':'contract fixture',auto?'one switch':'two switches','predownload, hard-disconnect, actual door/combat, checkpoint, return/reopen/resume');
 }
}finally{await browser.close();server.closeAllConnections();server.close()}
