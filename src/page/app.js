// In-page controller for Doom Port for Scriptable.
// GPL-2.0-or-later. See LICENSE and NOTICE.md.
// engineOffsets are addresses of engine globals measured from engine/doom.wasm
// (sha256 pinned in engine/SHA256SUMS). tools/build.py refuses other binaries.
const autoBoot=true, BUILD_INFO=/*{{BUILD_INFO}}*/{}, engineOffsets={"MainDef":430152,"consoleplayer":966320,"currentMenu":971664,"demoplayback":968812,"gameepisode":968640,"gamekeydown":966336,"gamemap":967440,"gamemode":388104,"gamestate":967380,"itemOn":971660,"key_nextweapon":482316,"key_prevweapon":482312,"menuactive":971688,"messageNeedsInput":971700,"messageToPrint":971692,"mus_playing":1173512,"music_module":481020,"music_opl_module":378436,"next_weapon":967384,"paused":968656,"players":967488,"saveCharIndex":971712,"saveSlot":971716,"saveStringEnter":971704,"savegamestrings":971408,"sound_module":481032,"usergame":969600};
(function DoomPocketShell(){
"use strict";
const $=(q)=>document.querySelector(q), canvas=$('#canvas'), statusLine=$('#status'), boot=$('#boot'), power=$('#power');
const buf=(str)=>{const b=atob(str),out=new Uint8Array(b.length);for(let i=0;i<b.length;i++)out[i]=b.charCodeAt(i);return out};
const b64=(bytes)=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const textEncoder=new TextEncoder();
const engineLog=[], errors=[];
let initialMain=false, queuedMenu=false;
let control=null, wadInfo=null, offsetsOK=true, userWadError='', lastStat='';
let ready=false, started=false, failed=false, custom=null, pending=null, native=false, saves=Object.create(null), lastSave='', activeID=null;
function read(n){return Module.HEAP32 && engineOffsets[n]!==undefined ? Module.HEAP32[engineOffsets[n]>>>2] : 0}
function write(n,v){Module.HEAP32[engineOffsets[n]>>>2]=v}
function mode(){
 if(!started||failed)return 'boot';
 if(read('saveStringEnter'))return 'save';
 if(read('messageToPrint'))return 'message';
 if(read('menuactive'))return 'menu';
 return read('gamestate')===3||read('demoplayback')?'title':'play';
}
function parse(raw){
 let o;try{o=JSON.parse(raw||'{}')}catch(_){return Object.create(null)}
 if(!o||typeof o!=='object')return Object.create(null);
 const out=Object.create(null);for(const id of Object.keys(o).slice(0,20)){
  if(!/^(shareware|wad-[0-9a-f]{8})$/.test(id)||!o[id]||typeof o[id]!=='object')continue;
  const group=Object.create(null);for(const slot of Object.keys(o[id]))if(/^doomsav[0-5]\.dsg$/.test(slot)&&typeof o[id][slot]==='string'&&o[id][slot].length<=1024*1024&&/^[A-Za-z0-9+/=]+$/.test(o[id][slot]))group[slot]=o[id][slot];
  out[id]=group;
 }
 return out;
}
try{saves=parse(localStorage.getItem('doom-pocket-saves-1'))}catch(_){}
try{
 const startup=JSON.parse(document.getElementById('pocket-native-state').textContent);
 if(startup && startup.native===true){
  native=true;
  if(typeof startup.raw==='string')saves=parse(startup.raw);
 }
}catch(_){}
window.DoomPocket=Object.freeze({
 restore(raw){if(started)return false;native=true;if(raw)saves=parse(raw);return true},
 takeWrite(){try{collectSaves()}catch(_){}const p=pending;pending=null;return p},
 takeControl(){const c=control;control=null;return c},
 retryWrite(p){if(!pending)pending=p},
 inspect(){return {ready,started,failed,offsetsOK,wad:wadInfo,mode:mode(),episode:read('gameepisode'),map:read('gamemap'),menuItem:read('itemOn'),native,saveNames:Object.keys(saves[activeID]||{}),audio:Module.SDL2?.audioContext?.state||null,musicDevice:read('music_module'),logs:engineLog.slice(),errors:errors.slice(),keys:[...held.keys()]} }
});
function collectSaves(){
 if(!started||!activeID)return;
 let stat='';const present=[];
 for(let i=0;i<6;i++){
  const path='/savefiles/doomsav'+i+'.dsg';
  try{if(Module.FS.analyzePath(path).exists){const st=Module.FS.stat(path);stat+=i+':'+st.size+':'+(+st.mtime)+';';present.push(i)}}catch(_){}
 }
 if(stat===lastStat)return;
 lastStat=stat;
 const group=Object.create(null);
 for(const i of present){
  const file='doomsav'+i+'.dsg';
  try{const bytes=Module.FS.readFile('/savefiles/'+file);if(bytes.length>0&&bytes.length<=786432)group[file]=b64(bytes)}catch(_){}
 }
 const sig=JSON.stringify(group);
 if(sig===lastSave)return;
 lastSave=sig;saves[activeID]=group;
 const packed=JSON.stringify(saves);
 if(native)pending=packed;
 else {try{localStorage.setItem('doom-pocket-saves-1',packed)}catch(_){}}
}
function checkWad(bytes){
 if(bytes.length<12||bytes.length>48000000)throw Error('Choose an IWAD under 48 MB.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), tag=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n)).replace(/\0.*$/s,'');
 const count=view.getUint32(4,true), dir=view.getUint32(8,true);
 if(tag(0,4)!=='IWAD'||count<1||count>20000||dir<12||dir+count*16>bytes.length)throw Error('That file is not an IWAD (PWAD mods are not supported).');
 const lumps=new Set();for(let i=0;i<count;i++){
  const p=dir+16*i, offset=view.getUint32(p,true), len=view.getUint32(p+4,true);
  if(len&&offset+len>bytes.length)throw Error('The WAD appears truncated.');
  lumps.add(tag(p+8,8));
 }
 const doom1=lumps.has('E1M1'), doom2=lumps.has('MAP01');
 if(!lumps.has('PLAYPAL')||(!doom1&&!doom2)||(doom1&&doom2))throw Error('That IWAD has no playable DOOM-format maps.');
 const episode=doom2?1:[1,2,3,4].filter(n=>lumps.has('E'+n+'M1')).length;
 const freedoom=lumps.has('FREEDOOM');
 let hash=0x811c9dc5;for(const x of bytes)hash=Math.imul(hash^x,0x01000193);
 return {key:'wad-'+(hash>>>0).toString(16).padStart(8,'0'),episode,bytes,doom2,freedoom,maps:[...lumps].filter(n=>/^(E[1-4]M[1-9]|MAP[0-3][0-9])$/.test(n)).length,file:doom2?'doom2.wad':(episode>1?'doom.wad':'doom1.wad')};
}
const cfg=`force_software_renderer 0
startup_delay 0
show_diskicon 0
grabmouse 0
fullscreen 0
aspect_ratio_correct 1
sfx_volume 8
music_volume 8
show_messages 1
key_right 77
key_left 75
key_up 72
key_down 80
key_strafeleft 30
key_straferight 32
key_fire 29
key_use 57
key_speed 42
key_prevweapon 16
key_nextweapon 18
use_mouse 0
use_joystick 0
screenblocks 10
detaillevel 0
snd_channels 8
snd_musicdevice 3
snd_sfxdevice 3
usegamma 0
vanilla_keyboard_mapping 1
`;
window.__doomStage='preparing the WebAssembly engine';
if(typeof WebAssembly!=='object')throw Error('WebAssembly is not available in this WebView.');
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(_){}
// FNV-1a 32 of the engine binary; offsets above only fit the pinned build.
function fnv(bytes){let h=0x811c9dc5;for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],0x01000193);return (h>>>0).toString(16).padStart(8,'0')}
function takeText(id){const el=document.getElementById(id);if(!el)return '';const t=el.textContent;el.remove();return t.trim()}
function stage(text,name){if(statusLine&&!failed)statusLine.textContent=text;if(name)window.__doomStage=name;if(window.__doomProgress)window.__doomProgress()}
window.Module={
 canvas,noInitialRun:true,noExitRuntime:true,
 print(t){engineLog.push(String(t));if(engineLog.length>96)engineLog.shift()},
 printErr(t){errors.push(String(t));if(errors.length>48)errors.shift()},
 onRuntimeInitialized(){
  window.__doomStage='running the game';ready=true;
  if(power)power.disabled=false;
  stage('Engine ready','running the game');
  $('#machine').classList.add('ready');
  if(autoBoot){stage('Unpacking game data…','unpacking the game data');setTimeout(start,40);return}
 },
 onAbort(s){errors.push(String(s));if(!failed){showFailure('Engine stopped.');window.__doomReport(window.__doomStage,s)}},
 quit(code,cause){if(code===0&&initialMain)throw cause;if(code===0)showFailure('Session ended. Close this screen (top-left) and run the script again to keep playing.');else showFailure('The game stopped. Close this screen and run the script again.');throw cause}
};
function showFailure(text){
 failed=true;releaseAll();boot.hidden=false;boot.classList.add('boot-error');
 if(power){power.disabled=true;power.textContent='POWER OFF'}
 const importer=$('#import');if(importer)importer.hidden=true;statusLine.textContent=text;
 if(typeof Browser!=='undefined')Browser.mainLoop?.pause();
}
// Game data: an IWAD the user supplied through the launcher (#pocket-user-wad,
// raw base64) wins; otherwise the bundled Freedoom IWAD (#pocket-wad, zlib).
function loadWad(){
 if(document.getElementById('pocket-user-wad')){
  const label=document.getElementById('pocket-user-wad').dataset.label||'YOUR WAD';
  try{const w=checkWad(buf(takeText('pocket-user-wad')));w.label=label;w.user=true;return w}
  catch(e){userWadError=String(e.message||e)}
 }
 const el=document.getElementById('pocket-wad');if(!el)throw Error('No game data in this build.');
 const fmt=el.dataset.format, label=el.dataset.label||'GAME DATA';
 let bytes=buf(takeText('pocket-wad'));if(fmt==='zlib')bytes=fflate.unzlibSync(bytes);
 const w=checkWad(bytes);w.label=label;return w;
}
function sane(){
 const gm=read('gamemode'), gs=read('gamestate');
 return gm>=0&&gm<=4&&gs>=0&&gs<=4;
}
function start(){
 if(!ready||started||failed||(!autoBoot&&power?.disabled))return;
 if(power)power.disabled=true;
 try{
  const wad=custom||loadWad();
  if(userWadError&&!wad.user&&!start.warned){
   start.warned=true;custom=wad;
   stage('Your WAD could not be used ('+userWadError+'). Starting Freedoom instead…');
   setTimeout(start,3500);return;
  }
  custom=null;wadInfo={label:wad.label,user:!!wad.user,doom2:wad.doom2,freedoom:wad.freedoom,episodes:wad.episode,maps:wad.maps};
  const bl=document.getElementById('bootLabel');if(bl)bl.textContent=wad.label;
  stage('Starting game…','booting the game');
  activeID=wad.key;lumpNames=lumpSet(wad.bytes);Module.FS.mkdir('/savefiles');Module.FS.writeFile('/'+wad.file,wad.bytes,{canOwn:true});Module.FS.writeFile('/default.cfg',textEncoder.encode(cfg));Module.FS.writeFile('/extra.cfg',textEncoder.encode(cfg));
  const group=saves[activeID]||{};for(const [file,value] of Object.entries(group))Module.FS.writeFile('/savefiles/'+file,buf(value));
  lastSave=JSON.stringify(group);
  started=true;canvas.focus({preventScroll:true});
  initialMain=true;callMain(['-iwad',wad.file,'-window','-nogui','-config','/default.cfg','-extraconfig','/extra.cfg','-savedir','/savefiles']);initialMain=false;boot.hidden=true;
  offsetsOK=offsetsOK&&sane();
  if(!offsetsOK)errors.push('Engine sanity check failed: cheats and save naming disabled.');
 }catch(e){errors.push(String(e));showFailure('The game could not start.');window.__doomReport('booting the game',e.message||e)}
}
power?.addEventListener('click',start);
function def(name){
 if(/^weapon[1-7]$/.test(name)){
  const digit=name.slice(-1);return ['Digit'+digit,48+Number(digit),digit];
 }
 const fixed={up:['ArrowUp',38],down:['ArrowDown',40],left:['ArrowLeft',37],right:['ArrowRight',39],fire:['ControlLeft',17,'Control'],use:['Space',32,' '],esc:['Escape',27],yes:['KeyY',89,'y'],no:['KeyN',78,'n'],enter:['Enter',13],back:['Backspace',8],prev:['KeyQ',81,'q'],next:['KeyE',69,'e'],sl:['KeyA',65,'a'],sr:['KeyD',68,'d'],run:['ShiftLeft',16,'Shift'],save:['F2',113],load:['F3',114],sound:['F4',115],alt:['AltLeft',18,'Alt'],map:['Tab',9]};
 return fixed[name];
}
function dispatch(type,name){
 const d=def(name);if(!d)return;
 const e=new KeyboardEvent(type,{key:d[2]||d[0],code:d[0],bubbles:true,cancelable:true,location:d[0].endsWith('Left')?1:0,ctrlKey:name==='fire'&&type==='keydown',shiftKey:name==='run'&&type==='keydown'});
 for(const prop of ['keyCode','which'])try{Object.defineProperty(e,prop,{get:()=>d[1]})}catch(_){}
 canvas.dispatchEvent(e);
}
const held=new Map(), pointers=new Map();
function press(name,owner){
 let set=held.get(name);if(!set){set=new Set();held.set(name,set);dispatch('keydown',name)}set.add(owner);
}
function release(name,owner){
 const set=held.get(name);if(!set)return;set.delete(owner);
 if(!set.size){held.delete(name);dispatch('keyup',name)}
}
let strafing=false, running=false, lastMode='boot';
function releaseAll(){
 for(const name of held.keys())dispatch('keyup',name);held.clear();pointers.clear();
 for(const e of document.querySelectorAll('.on,.active'))e.classList.remove('on','active');
 running=false;strafing=false;
 for(const role of ['run','strafe'])$('[data-role="'+role+'"]')?.setAttribute('aria-pressed','false');
}
function saveName(){
 if(!offsetsOK||read('saveCharIndex')!==0)return;
 const slot=read('saveSlot'), ep=read('gameepisode'), map=read('gamemap');
 if(slot<0||slot>5)return;
 const name=textEncoder.encode((wadInfo&&wadInfo.doom2?'MAP'+String(map).padStart(2,'0'):'E'+ep+'M'+map)+' POCKET SAVE'), addr=engineOffsets.savegamestrings+24*slot;
 Module.HEAPU8.set(name,addr);Module.HEAPU8[addr+name.length]=0;write('saveCharIndex',name.length);
}
function keyFor(role){
 const m=mode();
 if(m==='boot')return null;
 if(role==='menu'||role==='options')return 'esc';
 if(role==='a'||role==='confirm'){
  if(m==='save'){saveName();return 'enter'}
  if(m==='message')return 'yes';
  if(m==='menu')return 'enter';
  if(m==='title')return 'esc';
  return role==='confirm'?'use':'fire';
 }
 if(role==='b'||role==='cancel'){
  if(m==='message')return 'no';
  if(m==='save')return 'esc';
  if(m==='menu')return read('currentMenu')===engineOffsets.MainDef?'esc':'back';
  if(m==='title')return 'esc';
  return role==='cancel'?null:'use';
 }
 if(m==='menu'&&['up','down','left','right'].includes(role))return role;
 if(m==='play'&&role==='run-hold')return 'run';
 if(m==='play'&&role==='strafe-hold')return 'alt';
 return m==='play'?role:null;
}
const pad=$('#pad');
function padMove(ev){
 const p=pointers.get(ev.pointerId);if(!p)return;
 const r=pad.getBoundingClientRect(), x=(ev.clientX-r.left-r.width/2)/(r.width/2), y=(ev.clientY-r.top-r.height/2)/(r.height/2);
 const gameplay=mode()==='play', wanted=new Set();
 const ax=Math.abs(x),ay=Math.abs(y);
 if(Math.max(ax,ay)>.23){
  if(ax>.22&&(gameplay?ax>=ay*.48:ax>ay))wanted.add(x<0?(strafing&&gameplay?'sl':'left'):(strafing&&gameplay?'sr':'right'));
  if(ay>.22&&(gameplay?ay>=ax*.48:ay>=ax))wanted.add(y<0?'up':'down');
 }
 for(const k of p.keys)if(!wanted.has(k))release(k,ev.pointerId);
 for(const k of wanted)if(!p.keys.has(k))press(k,ev.pointerId);
 p.keys=wanted;
 for(const el of pad.querySelectorAll('[data-dir]'))el.classList.toggle('active',wanted.has(el.dataset.dir)||(el.dataset.dir==='left'&&wanted.has('sl'))||(el.dataset.dir==='right'&&wanted.has('sr')));
}
function wakeAudio(){
 const audio=Module.SDL2?.audioContext;
 if(audio&&(audio.state==='suspended'||audio.state==='interrupted'))audio.resume().catch(()=>{});
}
function down(el,ev){
 if(ev.button!==0&&ev.pointerType==='mouse')return;
 ev.preventDefault();if(failed)return;
 if(!started){
  if(autoBoot&&['a','menu','options','confirm'].includes(el.dataset.role))queuedMenu=true;
  return;
 }
 if(Panel.isOpen()){Panel.input(el,ev);return}
 if(el.dataset.role==='options'){Panel.open();return}
 try{el.setPointerCapture(ev.pointerId)}catch(_){}
 wakeAudio();
 if(el===pad){
  if([...pointers.values()].some(x=>x.el===pad))return;
  pointers.set(ev.pointerId,{el,keys:new Set()});padMove(ev);return;
 }
 const role=el.dataset.role;
 if(role==='run'||role==='strafe'){
  if(mode()!=='play')return;
  if(role==='run'){running=!running;if(running)press('run','toggle');else release('run','toggle')}
  else strafing=!strafing;
  const live=role==='run'?running:strafing;el.classList.toggle('on',live);el.setAttribute('aria-pressed',String(live));return;
 }
 const key=keyFor(role);if(!key)return;
 pointers.set(ev.pointerId,{el,keys:new Set([key]),start:performance.now()});el.classList.add('on');press(key,ev.pointerId);
}
function end(ev){
 const p=pointers.get(ev.pointerId);if(!p)return;
 for(const k of p.keys){
  const remain=p.start===undefined?0:70-(performance.now()-p.start);
  if(ev.type==='pointerup'&&remain>0&&(k==='fire'||k==='use')){
   const owner=Symbol(k);press(k,owner);release(k,ev.pointerId);setTimeout(()=>release(k,owner),remain);
  }else release(k,ev.pointerId);
 }
 pointers.delete(ev.pointerId);p.el.classList.remove('on');
 if(p.el===pad)for(const el of pad.querySelectorAll('.active'))el.classList.remove('active');
}
for(const el of [pad,...document.querySelectorAll('[data-role]')]){
 el.addEventListener('pointerdown',e=>down(el,e));
 for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,end);
}
pad.addEventListener('pointermove',padMove);

// ---- Pocket Options + Cheats -------------------------------------------------
// Engine addresses measured from this exact engine build (like engineOffsets).
const HOOK={automap:961116,amCheat:961416,skill:968644};
const PLR={powers:52,cheats:204};
let lumpNames=null;
function lumpSet(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=v.getUint32(4,true),d=v.getUint32(8,true),out=new Set();
 for(let i=0;i<n;i++){let s='';for(let j=0;j<8;j++){const c=bytes[d+16*i+8+j];if(!c)break;s+=String.fromCharCode(c)}out.add(s.toUpperCase())}
 return out;
}
const Panel=(()=>{
 const box=$('#pocketPanel'), list=$('#ppList'), titleEl=$('#ppTitle'), subEl=$('#ppSub'), toastEl=$('#ppToast'), backBtn=$('#ppBack');
 const peek=a=>Module.HEAP32?Module.HEAP32[a>>>2]:0;
 const P=off=>peek(engineOffsets.players+off);
 let open=false,page='root',sel=0,prevMenu=0,busy=false,toastTimer=0;
 const lastSel={};
 const EPISODES=['EPISODE 1','EPISODE 2','EPISODE 3','EPISODE 4'];
 const POWERS=[['v','INVULNERABILITY','timed'],['s','BERSERK','strength'],['i','PARTIAL INVISIBILITY','timed'],['r','RADIATION SUIT','timed'],['a','COMPUTER AREA MAP','level'],['l','LIGHT AMPLIFICATION','timed']];
 const EXTRA=[['41','INTERMISSION','D_INTER',['INTER']],['42','TITLE','D_INTRO',['INTRO','INTROA']],['43','ENDING','D_BUNNY',['BUNNY']],['44','VICTORY','D_VICTOR',['VICTOR']]];
 const has=name=>!lumpNames||lumpNames.has(name);
 const inLevel=()=>started&&!failed&&read('gamestate')===0&&!read('demoplayback')&&!!read('usergame');
 const nightmare=()=>peek(HOOK.skill)===4;
 function nowPlaying(){
  const p=read('mus_playing');if(!p)return '';
  const s=peek(p);let o='';for(let i=0;i<8;i++){const c=Module.HEAPU8[s+i];if(!c)break;o+=String.fromCharCode(c)}
  return o.toUpperCase();
 }
 function key(ch,type){
  const up=ch.toUpperCase(),code=/[0-9]/.test(ch)?'Digit'+ch:'Key'+up,kc=up.charCodeAt(0);
  const e=new KeyboardEvent(type,{key:ch,code,bubbles:true,cancelable:true});
  for(const prop of ['keyCode','which'])try{Object.defineProperty(e,prop,{get:()=>kc})}catch(_){}
  canvas.dispatchEvent(e);
 }
 function typeKeys(text){for(const ch of text){key(ch,'keydown');key(ch,'keyup')}}
 function say(text){
  toastEl.textContent=text||'';clearTimeout(toastTimer);
  if(text)toastTimer=setTimeout(()=>{toastEl.textContent=''},3200);
 }
 // Types a cheat into the running game. Q and E (previous/next weapon) are
 // unbound while it is typed so codes like IDDQD don't also switch weapons.
 function runCheat(code,opts={}){
  if(busy||!inLevel())return;
  busy=true;
  const kp=read('key_prevweapon'),kn=read('key_nextweapon'),began=performance.now();
  const zHeld=engineOffsets.gamekeydown+122*4, ep0=read('gameepisode'), map0=read('gamemap');
  write('key_prevweapon',0);write('key_nextweapon',0);
  releaseAll();write('menuactive',0);prevMenu=0;
  Module.HEAP32[zHeld>>>2]=0;
  if(opts.automap&&!peek(HOOK.automap)){dispatch('keydown','map');dispatch('keyup','map')}
  typeKeys('z'+code);
  // Sentinel: Z is unbound. The engine handles keys in order, so once it marks
  // Z as held, every cheat key typed before it has been handled.
  key('z','keydown');
  const finish=()=>{
   key('z','keyup');
   write('key_prevweapon',kp);write('key_nextweapon',kn);busy=false;
   if(opts.close){if(page==='warp')page='cheats';close();return}
   if(open){write('menuactive',1);render();say(opts.toast?opts.toast():'')}
  };
  (function wait(){
   if(peek(zHeld)||read('gameepisode')!==ep0||read('gamemap')!==map0||performance.now()-began>1500)finish();
   else setTimeout(wait,15);
  })();
 }
 function entries(){
  const live=inLevel(),nm=live&&nightmare(),out=[];
  const item=(o)=>out.push(Object.assign({type:'item'},o));
  const sec=(label)=>out.push({type:'sec',label});
  const st=on=>[on?'ON':'OFF',on];
  const cheatOff=!live||nm||!offsetsOK;
  if(page==='root'){
   item({label:'GAME MENU',hint:'NEW GAME · SAVE · LOAD · SOUND · QUIT',go:()=>{const was=prevMenu;close();if(!was){const o=Symbol('pp');press('esc',o);setTimeout(()=>release('esc',o),90)}}});
   item({label:'CHEATS',hint:live?'GOD MODE · WEAPONS · WARP · MUSIC':'START OR LOAD A GAME TO USE',go:()=>show('cheats')});
   item({label:'GAME DATA',hint:wadInfo?wadInfo.label:'',state:['›',false],go:()=>show('data')});
   return out;
  }
  if(page==='data'){
   sec('NOW PLAYING');
   item({label:wadInfo?wadInfo.label:'UNKNOWN',hint:wadInfo?(wadInfo.doom2?'DOOM II FORMAT · ':'')+wadInfo.maps+' MAPS'+(wadInfo.user?' · YOUR OWN FILE':' · BUNDLED, FREE (BSD)'):'',off:true});
   sec('USE YOUR OWN GAME FILE');
   item({label:'CHOOSE GAME DATA ON NEXT LAUNCH',hint:'PICK A DOOM.WAD / DOOM2.WAD YOU OWN',go:()=>{control='choose-data';say('CLOSE THIS SCREEN AND RUN THE SCRIPT AGAIN')}});
   return out;
  }
  if(page==='cheats'){
   sec('PLAYER');
   item({label:'GOD MODE',hint:'IDDQD',state:st(P(PLR.cheats)&2),off:cheatOff,go:()=>runCheat('iddqd',{toast:()=>P(PLR.cheats)&2?'GOD MODE ON':'GOD MODE OFF'})});
   item({label:'NO CLIPPING',hint:'IDSPISPOPD · WALK THROUGH WALLS',state:st(P(PLR.cheats)&1),off:cheatOff,go:()=>runCheat('idspispopd',{toast:()=>P(PLR.cheats)&1?'NO CLIPPING ON':'NO CLIPPING OFF'})});
   item({label:'WEAPONS, AMMO, KEYS + ARMOR',hint:'IDKFA',off:cheatOff,go:()=>runCheat('idkfa',{toast:()=>'ALL WEAPONS, FULL AMMO, KEYS + ARMOR'})});
   item({label:'WEAPONS, AMMO + ARMOR',hint:'IDFA · NO KEYS',off:cheatOff,go:()=>runCheat('idfa',{toast:()=>'ALL WEAPONS, FULL AMMO + ARMOR'})});
   item({label:'CHAINSAW',hint:'IDCHOPPERS',off:cheatOff,go:()=>runCheat('idchoppers',{toast:()=>'CHAINSAW ADDED'})});
   sec('POWER-UPS · IDBEHOLD');
   // Vanilla rules: timed power-ups switch off by dropping to 1 tic; berserk drops
   // to 0; the computer map lasts the whole level and can't be switched off.
   POWERS.forEach(([k,name,kind],i)=>{
    const t=P(PLR.powers+4*i),on=kind==='timed'?t>1:t>0,label=on?(kind==='timed'?Math.ceil(t/35)+'S':'ON'):'OFF';
    item({label:name,hint:'IDBEHOLD'+k.toUpperCase()+(kind==='level'?' · LASTS THE LEVEL':''),state:[label,on],off:cheatOff,
     go:()=>runCheat('idbehold'+k,{toast:()=>name+(on?(kind==='level'?' STAYS ON THIS LEVEL':' OFF'):' ON')})});
   });
   sec('MAP + LEVEL');
   const am=['OFF','MAP','ALL'][peek(HOOK.amCheat)]||'OFF';
   item({label:'REVEAL AUTOMAP',hint:'IDDT · OPENS THE MAP · TAP AGAIN TO CYCLE',state:[am,am!=='OFF'],off:!live,go:()=>runCheat('iddt',{automap:true,toast:()=>['AUTOMAP: NORMAL','AUTOMAP: FULL MAP','AUTOMAP: MAP + ALL OBJECTS'][peek(HOOK.amCheat)]||''})});
   item({label:'SHOW POSITION',hint:'IDMYPOS · RETURNS TO THE GAME',off:cheatOff,go:()=>runCheat('idmypos',{close:true})});
   item({label:'WARP TO LEVEL',hint:'IDCLEV',state:['›',false],off:!live,go:()=>show('warp')});
   item({label:'CHANGE MUSIC',hint:'IDMUS · JUKEBOX',state:['›',false],off:cheatOff,go:()=>show('music')});
   return out;
  }
  if(page==='warp'){
   const ce=read('gameepisode'),cm=read('gamemap');
   if(has('MAP01')&&lumpNames){
    sec('MAPS');
    for(let m=1;m<=32;m++){const id='MAP'+String(m).padStart(2,'0');if(has(id))item({cls:'cell'+(m===cm?' cur':''),label:String(m).padStart(2,'0'),aria:'Warp to '+id,off:!live,go:()=>runCheat('idclev'+String(m).padStart(2,'0'),{close:true})})}
    return out;
   }
   for(let e=1;e<=4;e++){
    if(!has('E'+e+'M1')||(lumpNames&&!lumpNames.has('E'+e+'M1')))continue;
    sec('EPISODE '+e+' · '+EPISODES[e-1]);
    for(let m=1;m<=9;m++)item({cls:'cell'+(e===ce&&m===cm?' cur':''),label:'M'+m,aria:'Warp to E'+e+'M'+m,off:!live||!has('E'+e+'M'+m),go:()=>runCheat('idclev'+e+m,{close:true})});
   }
   return out;
  }
  if(page==='music'){
   const now=nowPlaying();
   for(let e=1;e<=3;e++){
    if(!has('D_E'+e+'M1'))continue;
    sec('EPISODE '+e+' MUSIC');
    for(let m=1;m<=9;m++){
     const id='E'+e+'M'+m;
     item({cls:'cell'+(now===id?' cur':''),label:'M'+m,aria:'Play '+id+' music',off:cheatOff||!has('D_'+id),go:()=>runCheat('idmus'+e+m,{toast:()=>'NOW PLAYING '+id})});
    }
   }
   sec('OTHER');
   for(const [num,name,lump,ids] of EXTRA)item({cls:'wide'+(ids.includes(now)?' cur':''),label:name,off:cheatOff||!has(lump),go:()=>runCheat('idmus'+num,{toast:()=>'NOW PLAYING '+name})});
   return out;
  }
  return out;
 }
 function headline(){
  const live=inLevel();
  if(page==='root')return ['OPTIONS','SCRIPTABLE PORT'];
  if(page==='data')return ['GAME DATA',''];
  const note=!live?'START OR LOAD A GAME':nightmare()?'NIGHTMARE: CHEATS OFF':'';
  if(page==='cheats')return ['CHEATS',note];
  if(page==='warp')return ['WARP',note||('NOW E'+read('gameepisode')+'M'+read('gamemap'))];
  if(page==='music'){const n=nowPlaying();return ['MUSIC',note||(n?'NOW '+n:'')]}
  return ['',''];
 }
 function items(){return [...list.querySelectorAll('.pp-item')]}
 function mark(){
  const all=items();
  all.forEach((b,i)=>b.dataset.sel=String(i===sel));
  const it=all[sel];if(!it)return;
  const top=it.offsetTop,bottom=top+it.offsetHeight;
  if(top<list.scrollTop+2)list.scrollTop=Math.max(0,top-14);
  else if(bottom>list.scrollTop+list.clientHeight-2)list.scrollTop=bottom-list.clientHeight+3;
 }
 function render(){
  const keep=list.scrollTop,[t,s]=headline();
  titleEl.textContent=t;subEl.textContent=s;backBtn.textContent=page==='root'?'RESUME':'BACK';
  const nodes=[];
  for(const e of entries()){
   if(e.type==='sec'){const d=document.createElement('div');d.className='pp-sec';d.textContent=e.label;nodes.push(d);continue}
   const b=document.createElement('button');b.type='button';b.className='pp-item'+(e.cls?' '+e.cls:'');b.disabled=!!e.off;
   if(e.aria)b.setAttribute('aria-label',e.aria);
   if(e.cls){b.textContent=e.label}
   else{
    const span=document.createElement('span');span.textContent=e.label;
    if(e.hint){const sm=document.createElement('small');sm.textContent=e.hint;span.append(sm)}
    b.append(span);
    if(e.state){const i=document.createElement('i');i.textContent=e.state[0];if(e.state[1])i.className='on';b.append(i)}
   }
   b.addEventListener('click',()=>{const all=items();sel=all.indexOf(b);mark();if(!b.disabled&&!busy)e.go()});
   nodes.push(b);
  }
  list.replaceChildren(...nodes);list.scrollTop=keep;
  const all=items();
  if(!all[sel]||all[sel].disabled){const f=all.findIndex(b=>!b.disabled);sel=f<0?0:f}
  mark();
 }
 function show(next){
  lastSel[page]=sel;page=next;
  const all0=null;sel=lastSel[next]??0;list.scrollTop=0;say('');render();
  if(next==='warp'||next==='music'){const cur=items().findIndex(b=>b.classList.contains('cur'));if(cur>=0&&lastSel[next]===undefined){sel=cur;mark()}}
 }
 function back(){if(page==='root')close();else show(page==='cheats'||page==='data'?'root':'cheats')}
 function nav(dir){
  const all=items();if(!all.length)return;
  const cur=all[sel]||all[0],c=cur.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2;
  let best=-1,bd=Infinity;
  all.forEach((b,i)=>{
   if(i===sel||b.disabled)return;
   const r=b.getBoundingClientRect(),dx=r.left+r.width/2-cx,dy=r.top+r.height/2-cy;
   const vertical=dir==='up'||dir==='down';
   const ok=dir==='up'?dy<-3:dir==='down'?dy>3:dir==='left'?dx<-3&&Math.abs(dy)<c.height*.6:dx>3&&Math.abs(dy)<c.height*.6;
   if(!ok)return;
   const d=vertical?Math.abs(dy)+Math.abs(dx)*.35:Math.abs(dx)+Math.abs(dy)*3;
   if(d<bd){bd=d;best=i}
  });
  if(best<0&&(dir==='left'||dir==='right')){
   const step=dir==='left'?-1:1;for(let i=sel+step;i>=0&&i<all.length;i+=step)if(!all[i].disabled){best=i;break}
  }
  if(best>=0){sel=best;mark()}
 }
 function activate(){const b=items()[sel];if(b&&!b.disabled)b.click()}
 function openPanel(){
  if(open||!started||failed)return;
  releaseAll();
  prevMenu=read('menuactive');write('menuactive',1);   // freezes the world in single player
  open=true;box.hidden=false;say('');render();updateLegend();
 }
 function close(){
  if(!open)return;
  open=false;box.hidden=true;
  if(!busy)write('menuactive',prevMenu);
  try{canvas.focus({preventScroll:true})}catch(_){}
  updateLegend();
 }
 function input(el,ev){
  if(busy)return;
  if(el===pad){
   const r=pad.getBoundingClientRect(),x=ev.clientX-r.left-r.width/2,y=ev.clientY-r.top-r.height/2;
   if(Math.max(Math.abs(x),Math.abs(y))<r.width*.12)return;
   nav(Math.abs(x)>Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down'));return;
  }
  const role=el.dataset.role;
  if(['up','down','left','right'].includes(role))nav(role);
  else if(role==='sl')nav('left');
  else if(role==='sr')nav('right');
  else if(['a','confirm','use'].includes(role))activate();
  else if(['b','cancel'].includes(role))back();
  else if(['options','menu'].includes(role))close();
 }
 backBtn.addEventListener('click',back);
 return {open:openPanel,close,input,isOpen:()=>open,
  legend:skin=>skin==='keyboard'?'↑ ↓ SELECT · ENTER CHOOSE · BACKSPACE BACK':'↑ ↓ SELECT · A CHOOSE · B BACK'};
})();
let skinMode='pad';
const legends={
 pad:{play:'DRAG TO MOVE + TURN · A FIRE · B OPEN',title:autoBoot?'A OR START FOR MENU':'A OR MENU TO START',menu:'↑ ↓ SELECT · A CONFIRM · B BACK',save:'A SAVE SLOT · B CANCEL',message:'A CONFIRM · B CANCEL'},
 keyboard:{play:'WASD / ARROWS MOVE · CTRL FIRE · SPACE USE',title:'ENTER OR ESC FOR MENU',menu:'↑ ↓ SELECT · ENTER CONFIRM · BACKSPACE BACK',save:'ENTER SAVE SLOT · ESC CANCEL',message:'ENTER CONFIRM · BACKSPACE CANCEL'}
};
function updateLegend(){
 $('#legend').textContent=Panel.isOpen()?Panel.legend(skinMode):(legends[skinMode][mode()]||'LOADING…');
}
function setSkin(next){
 if(next===skinMode||!$('[data-layout="'+next+'"]'))return;
 releaseAll();wakeAudio();skinMode=next;
 for(const el of document.querySelectorAll('[data-layout],[data-skin-art]')){
  const which=el.dataset.layout||el.dataset.skinArt;el.hidden=which!==next;
 }
 pad.hidden=next!=='pad';
 $('#machine').dataset.skin=next;
 updateLegend();
}
for(const button of document.querySelectorAll('[data-skin-toggle]')){
 button.addEventListener('click',()=>setSkin(button.dataset.skinToggle));
}
window.addEventListener('blur',releaseAll);
document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseAll();collectSaves()}});
for(const name of ['contextmenu','selectstart','dragstart','gesturestart','gesturechange'])document.addEventListener(name,e=>e.preventDefault(),{passive:false});
for(const ev of ['touchend','pointerup','keydown'])window.addEventListener(ev,wakeAudio,{capture:true,passive:true});
window.addEventListener('keydown',e=>{
 if(!started&&e.key==='Enter'&&e.target!==power){
  if(autoBoot){e.preventDefault();queuedMenu=true}
  else if(ready){e.preventDefault();start()}
 }
});
setInterval(()=>{
 const m=mode();
 if(queuedMenu&&m==='title'){
  queuedMenu=false;
  const owner=Symbol('title');
  press('esc',owner);setTimeout(()=>release('esc',owner),90);
 }
 if(m!==lastMode){
  if(['menu','message','save','title'].includes(m))releaseAll();
  lastMode=m;updateLegend();
 }
},45);
setInterval(collectSaves,550);

function bootEngine(){
 stage('Unpacking engine…','unpacking the engine');
 setTimeout(()=>{
  try{
   const wasm=fflate.unzlibSync(buf(takeText('pocket-engine')));
   if(BUILD_INFO.engineFnv&&fnv(wasm)!==BUILD_INFO.engineFnv){offsetsOK=false;errors.push('Engine binary does not match the pinned build.')}
   Module.wasmBinary=wasm;
   stage('Starting engine…','starting the WebAssembly engine');
   const glue=document.createElement('script');glue.textContent=takeText('pocket-glue');document.body.appendChild(glue);
  }catch(e){showFailure('The engine could not load.');window.__doomReport(window.__doomStage,e.message||e)}
 },40);
}
setTimeout(bootEngine,30);

})();

