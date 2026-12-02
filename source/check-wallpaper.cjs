const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const bundledOriginal = path.join(__dirname,'original','index.html');
const inProject = fs.existsSync(bundledOriginal);
const folder = inProject ? path.resolve(__dirname,'..') : path.join(__dirname,'Kinetic-Lyrics-Line-Sync');
const projectFolder = path.join(folder,'Kinetic-Lyrics-Line-Sync');
const read = file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const html = read(path.join(projectFolder,'index.html'));
const original = read(inProject ? bundledOriginal : 'E:/SteamLibrary/steamapps/workshop/content/431960/3837239839/index.html');
const project = JSON.parse(read(path.join(projectFolder,'project.json')));
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const token = script.match(/BRIDGE_TOKEN='([a-f0-9]+)'/)[1];
const bridge = path.join(folder,'bridge.cjs');
const slice = (str,start,end)=>{
  const first=str.indexOf(start);
  const last=str.indexOf(end,first+start.length);
  assert(first>=0&&last>first,start+' through '+end);
  return str.slice(first,last);
};
assert(!project.workshopid && project.general.supportsaudioprocessing);
assert(!project.general.properties.provider);
assert.equal(project.general.properties.camera.value,'auto');
assert.equal(project.general.properties.camera.options.some(option=>option.value==='drift'),false);
assert(fs.existsSync(path.join(projectFolder,project.preview)));
assert(!html.includes('sl_sk_'));
new vm.Script(script);
new vm.Script(read(bridge));
for(const [start,end] of [
  ['function compStream(','function compHero('],
  ['function retire(c){','function showLine(i){'],
  ['function camEff(','const camK='],
  ['function pathArrange(','function pathWord('],
  ['function canvasKeep(','function camTravelOut('],
  ['function ribSet(','function ribTick('],
]){
  assert.equal(slice(html,start,end),slice(original,start,end),start);
}
assert(!html.includes('drift-world'));
assert(!html.includes('support-vocals'));
assert(html.includes('window.wallpaperRegisterMediaPropertiesListener||location.origin===BRIDGE_URL'));
assert(html.includes('window.wallpaperRegisterMediaPropertiesListener?.('));

function browserTimings(context={}){
  const browser=vm.createContext(context);
  vm.runInContext(
    slice(script,'const CJK=','function fallOut(')+
    slice(script,'const CREDIT=','const clean=')+
    slice(script,'function spicyWordTiming','function renderLyricsCredit'),browser);
  return browser;
}

function checkTimingAndClock(){
  const visible=[];
  const makeNode=()=>({
    style:{setProperty(key,value){this[key]=value},removeProperty(key){delete this[key]}},isConnected:true,children:[],
    classList:{add(key){this[key]=true},toggle(key,on){this[key]=on},remove(key){this[key]=false}},
    append(child){this.children.push(child);if(typeof child==='object')child.parent=this},
    replaceChildren(){this.children=[]},
    remove(){this.removed=true;this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this)},
  });
  const browser=browserTimings({S:{},VIS:{main:true},stage:{},document:{createElement:makeNode},addAdlib(line,text){
    const node=makeNode();
    visible.push({line,text,node});
    return node;
  }});
  const lines=browser.prepareSpicyLines([
    {t:2,text:'Hello world',cues:[[0,2.1],[3,2.3],[5,3.05]]},
    {t:4,text:'',inst:true},
    {t:6,text:'Just a line'},
  ]);
  assert.equal(lines.length,2);
  assert.deepEqual(Array.from(lines[0].wt),[2.1,3.05]);
  assert.equal(lines[1].wt,null);
  const [poster]=browser.prepareSpicyLines([{t:50.509,end:53.165,text:"I-I-I-I'm running",cues:[[0,50.509],[2,50.632],[4,50.821],[6,51.029],[9,51.484]]}]);
  const stutter=[{t:50.509,text:'I-'},{t:50.632,text:'I-'},{t:50.821,text:'I-'},{t:51.029,text:"I'm"}];
  assert.deepEqual(JSON.parse(JSON.stringify(poster.sy)),[stutter,null]);
  const rendered=browser.renderSpicyWord(makeNode(),"I-I-I-I'm",50.509,poster.sy[0]);
  assert.equal(browser.tickSpicyWord(rendered,50.5,.12),null);
  assert.equal(browser.tickSpicyWord(rendered,50.7,.12),rendered.syllables[1].el);
  assert.deepEqual(Array.from(rendered.syllables,s=>!!s.el.classList.on),[true,true,false,false]);
  assert.equal(browser.tickSpicyWord(rendered,51.029),rendered.syllables[3].el);
  const [cutOff]=browser.prepareSpicyLines([{t:28.33,end:31.05,text:'Буду твоим пёсиком',
    cues:[[0,28.33],[4,28.8],[9,29.3],[13,30.71]]}]);
  assert.equal(cutOff.lastSyllableAt,30.71);
  assert.equal(browser.spicyLineStart({t:31.06},cutOff,.5),30.86);
  assert.equal(browser.spicyLineStart({t:30.72},cutOff,.5),30.72);
  assert.equal(browser.spicyLineStart({t:31.06},{t:28.33},.5),30.56);
  const [aside]=browser.prepareSpicyLines([{t:1,text:"(yeah) I-I know",cues:[[0,1],[6,2],[8,2.2],[9,2.5]]}]);
  assert.deepEqual(Array.from(aside.wt),[2,2.5]);
  assert.equal(aside.sy[0][1].t,2.2);
  const words=Array.from({length:16},(_,i)=>'word'+i);
  let at=0;
  const cues=words.map((word,i)=>{
    const cue=[at,10+i*.2];
    at+=word.length;
    return cue;
  });
  const splitCues=cues.toSpliced(9,0,[cues[8][0]+2,11.65]);
  const split=browser.prepareSpicyLines([{t:10,text:words.join(' '),cues:splitCues}]);
  assert.equal(split.length,2);
  assert.equal(split[1].t,11.6);
  assert.deepEqual(Array.from(split[0].wt),cues.slice(0,8).map(([,t])=>t));
  assert.deepEqual(Array.from(split[1].wt),cues.slice(8).map(([,t])=>t));
  assert.equal(split[1].sy[0][1].t,11.65);
  const first={},second={};
  browser.S.spicyAdlibs=[{t:2,end:4,text:'echo again',cues:[[0,2],[4,3.2]]}];
  browser.updateSpicyAdlibs(1.9,first);
  assert.equal(visible.length,0);
  browser.updateSpicyAdlibs(2,first);
  const row=visible[0].node.children[0];
  assert(row.children[0].classList.on&&!row.children[2].classList.on);
  browser.updateSpicyAdlibs(3,first);
  assert.equal(visible.length,1);
  browser.updateSpicyAdlibs(3.2,second);
  assert.equal(visible.length,1);
  assert(row.children[2].classList.hot);
  browser.updateSpicyAdlibs(4.1,second);
  const fadingAdlib=Number(row.style.opacity);
  assert(fadingAdlib>0&&fadingAdlib<1&&!visible[0].node.removed);
  browser.updateSpicyAdlibs(4.25,null);
  assert(Number(row.style.opacity)<fadingAdlib&&!row.removed);
  browser.updateSpicyAdlibs(3.9,second);
  assert.equal(row.style.opacity,'');
  assert(row.children[2].classList.hot);
  browser.updateSpicyAdlibs(4.43,null);
  assert(visible[0].node.removed);

  vm.runInContext(slice(script,'function prepareSpicyOverlaps','const HID='),browser);
  vm.runInContext(slice(script,'const hashStr=','const seeded='),browser);
  vm.runInContext(slice(script,'const SMALL=','function compCenter(')+slice(script,'function compFlow(','function compStair('),browser);
  Object.assign(browser,{W:1400,H:250,measure:word=>({w:word.length*55,h:100})});
  Object.assign(browser.S,{scene:{x:0,y:0,w:1600,h:900},layoutSig:'test'});
  const collisions=browser.prepareSpicyLines([
    {t:158.091,end:160.915,text:'One',cues:[[0,158.091]]},
    {t:160.624,end:165.744,text:'Two',cues:[[0,160.624]]},
    {t:160.968,end:163.721,text:'Three',cues:[[0,160.968]]},
    {t:163.739,end:166.604,text:'Four',cues:[[0,163.739]]},
  ]);
  assert.equal(collisions.length,4);
  browser.S.lines=collisions;
  browser.prepareSpicyOverlaps(collisions);
  const voices=[];
  browser.build=(words,times,t,duration,custom,rect,fontPair)=>{
    const voice={words,times,rect,fontPair,g:makeNode(),draws:[]};
    voices.push(voice);
    return voice;
  };
  browser.drawSpicyVoice=(voice,p)=>voice.draws.push(p);
  browser.updateSpicyOverlaps(160.8);
  const long=voices[1];
  assert.notEqual(voices[0].rect.y,long.rect.y);
  const next=browser.updateSpicyOverlaps(161);
  assert.equal(browser.S.spicyOverlapVoices.size,3);
  assert.equal(voices.length,3);
  assert.equal(next,voices[2]);
  const fading=Number(voices[0].g.style.opacity);
  assert(fading>0&&fading<1);
  assert.equal(long.g.style.opacity,undefined);
  browser.updateSpicyOverlaps(161.2);
  assert(Number(voices[0].g.style.opacity)<fading);
  browser.updateSpicyOverlaps(161.3);
  assert(voices[0].g.removed);
  assert.equal(voices[2].fontPair,long.fontPair);
  const top=browser.compFlow(['Ты','икона','из','икон'],long.fontPair);
  const bottom=browser.compFlow(['Первый','человек,','покоривший','космическое','пространство'],long.fontPair);
  assert.equal(top.length,4);
  assert.equal(bottom.length,5);
  assert([...top,...bottom].every(unit=>unit.font===long.fontPair[0]&&unit.r===0&&!unit.deco));
  assert.deepEqual(long.draws,[160.8,161,161.2,161.3]);
  browser.updateSpicyOverlaps(163.8);
  assert.equal(voices.length,4);
  assert.deepEqual(long.draws,[160.8,161,161.2,161.3,163.8]);
  browser.updateSpicyOverlaps(165.8);
  assert(Number(long.g.style.opacity)<1&&!long.g.removed);
  browser.updateSpicyOverlaps(165.7);
  assert.equal(long.g.style.opacity,'');
  assert.equal(long.g.style['--overlap-exit-transform'],undefined);
  browser.updateSpicyOverlaps(166.09);
  assert.equal(browser.S.spicyOverlapVoices.size,1);
  assert(long.g.removed);
  browser.updateSpicyOverlaps(NaN);
  assert.equal(browser.S.spicyOverlapVoices.size,0);

  vm.runInContext(slice(script,'function timestampedPosition','function startWindowsMediaFallback'),browser);
  const {clockPosition, readWindowsClock, readNativeClock}=browser;
  const t0=1700000000000;
  const report=(position,ms,playing=true)=>({position,duration:260,rate:1,playing,updatedAt:t0+ms});
  let clock=readWindowsClock(null,report(0,0),t0+600,600);
  for(let elapsed=1200;elapsed<=180000;elapsed+=600){
    const time=Math.floor(elapsed/4800)*4800;
    const sample=elapsed>40000&&elapsed<54000?null:report(time/1000,time);
    if(sample)clock=readWindowsClock(clock,sample,t0+elapsed,elapsed);
    else clock=readNativeClock(clock,Math.floor(elapsed/1000),elapsed,true,false);
    assert(Math.abs(clockPosition(clock,elapsed)-elapsed/1000)<.1);
  }
  clock=readWindowsClock(clock,report(182,182000,false),t0+182300,182300);
  assert.equal(clockPosition(clock,186100),182);
  clock=readWindowsClock(clock,report(40,187000),t0+187300,187300);
  assert.equal(clockPosition(clock,187300),40.3);
}

function checkLocalTTML(){
  assert(html.includes('<details id="browser-panel" hidden>'));
  assert(html.includes('<summary aria-label="Настройки" title="Настройки"><span aria-hidden="true">&#9881;&#65038;</span></summary>'));
  const element=(localName,props,...childNodes)=>({
    localName,nodeType:1,childNodes,children:childNodes.filter(child=>child.nodeType===1),
    attributes:Object.entries(props).map(([name,value])=>({localName:name,value})),
    getAttribute:name=>props[name]??null,
  });
  const text=nodeValue=>({nodeType:3,nodeValue});
  const span=(begin,end,word)=>element('span',{begin,end},text(word));
  const paragraph=element('p',{begin:'00:02.000',end:'00:05.000'},
    span('00:02.000','00:02.400','Hel'),span('00:02.400','00:02.800','lo'),text(' '),
    span('00:02.800','00:04.000','world'),element('span',{role:'x-bg',begin:'00:03.000',dur:'2'},
      span('00:03.000','00:04.800','again')));
  const next=element('p',{begin:'00:03.500',end:'00:06.000'},text('Next line'));
  const documentElement=element('tt',{},element('body',{},element('div',{},paragraph,next)));
  const browser=vm.createContext({DOMParser:class{
    parseFromString(){return {documentElement,querySelector:()=>null}}
  }});
  vm.runInContext(slice(script,'function ttmlTime','function applyLocalLyrics'),browser);
  const result=browser.parseLocalTTML('<tt xmlns:itunes="http://music.apple.com/lyric-ttml-internal"/>');
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{
    lines:[{t:2,end:4,text:'Hello world',cues:[[0,2],[3,2.4],[5,2.8]]},{t:3.5,end:6,text:'Next line',cues:[]}],
    background:[{t:3,end:5,text:'again',cues:[[0,3]]}],
  });
  assert.equal(browser.ttmlTime('250ms',5,false),5.25);
  assert.equal(browser.ttmlTime('00:00:02.500',5,false),7.5);
  assert.throws(()=>browser.parseLocalTTML('<!DOCTYPE tt>'),/DTD/);
}

async function main(){
  checkTimingAndClock();
  checkLocalTTML();
  const live=process.argv.includes('--live');
  const installed=process.argv.includes('--installed');
  const env={...process.env};
  if(!live)env.SPICY_LYRICS_SECRET_KEY='sl_sk_testing';
  const port=live?38473:38474;
  const isolated=path.join(folder,'.bridge-test.cjs');
  if(!live)fs.writeFileSync(isolated,read(bridge).replace('PORT = 38473','PORT = '+port));
  const argv=live?[bridge]:['--require',path.join(__dirname,'mock-upstream.cjs'),isolated];
  const child=installed?null:spawn(process.execPath,argv,{env});
  try{
    if(child){
      const [ready]=await Promise.race([
        once(child.stdout,'data'),
        once(child,'exit').then(([code])=>{throw new Error('helper exited with '+code)}),
      ]);
      assert.match(String(ready),/ready/);
    }
    const endpoint='http://127.0.0.1:'+port+'/now-playing?';
    const headers={origin:'null','X-Kinetic-Lyrics':token};
    const root='http://127.0.0.1:'+port+'/';
    const page=await fetch(root);
    assert.equal(page.status,200);
    assert.match(page.headers.get('content-type'),/^text\/html/);
    assert.equal(page.headers.get('access-control-allow-origin'),null);
    assert.equal(page.headers.get('content-security-policy'),"frame-ancestors 'none'");
    const served=await page.text();
    assert(served.includes('location.origin===BRIDGE_URL'));
    assert(served.includes('<details id="browser-panel" hidden>'));
    assert(served.includes('ADLIB_EXIT_SECONDS=.42')&&served.includes('spicyLineStart(S.lines[k]'));
    const browser=browserTimings();
    const get=async(title,artist,album='',duration='')=>{
      const response=await fetch(endpoint+new URLSearchParams({title,artist,album,duration}),{headers});
      return {code:response.status,data:await response.json()};
    };
    if(live){
      const requestMedia=(origin,query='')=>fetch(root+'media'+query,{headers:{origin,'X-Kinetic-Lyrics':token}}).then(res=>res.json());
      const browserMedia=await requestMedia(root.slice(0,-1),'?artwork=1');
      assert.equal((await requestMedia('null','?artwork=1'))?.thumbnail,undefined);
      if(browserMedia?.thumbnail)assert.match(browserMedia.thumbnail,/^data:image\/(jpeg|png|gif|webp);base64,/);
      for(const [title,artist,duration] of [
        ['Bad Romance','Lady Gaga','294'],
        ['Буду твоим пёсиком','Пошлая Молли','196.341'],
        ['Беспечный рыцарь тьмы','Пошлая Молли','233.828'],
      ]){
        const {code,data}=await get(title,artist,'',duration);
        assert.equal(code,200);
        const lines=browser.prepareSpicyLines(data.lines);
        assert(lines.length>0);
        const wordTimed=lines.filter(line=>line.wt?.length).length;
        if(title==='Bad Romance')assert(wordTimed>0);
        console.log(JSON.stringify({title,source:data.credit.source,lines:lines.filter(line=>line.text).length,wordTimed}));
      }
      return;
    }
    const helper=title=>get(title,'Test artist','Test album','123.4');
    assert.equal((await fetch(root,{headers:{origin:'null'}})).status,403);
    const media=await fetch(root+'media',{headers:{origin:root.slice(0,-1),'X-Kinetic-Lyrics':token}});
    assert.equal(media.status,200);
    const preflight=await fetch(endpoint,{method:'OPTIONS',headers:{origin:'null'}});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),'null');
    assert.equal((await fetch(endpoint,{headers:{origin:'null'}})).status,403);
    const line=await helper('Line');
    assert.equal(line.code,200);
    assert.equal(browser.prepareSpicyLines(line.data.lines)[0].wt,null);
    const syllable=await helper('Syllable');
    assert.deepEqual(Array.from(browser.prepareSpicyLines(syllable.data.lines)[0].wt),[2.1,3.05]);
    assert.deepEqual(syllable.data.background,[{t:2.55,text:'oh yeah',end:5.5,cues:[[0,2.55],[2,4.81]]}]);
    assert.equal((await helper('Static')).data.reason,'no_sync');
    assert.equal((await helper('Likely')).data.reason,'no_match');
    assert.equal((await helper('Auth')).data.error,'api_auth');
    console.log('Original renderer, overlapping line exits, syllable and backing-vocal timing, local TTML, media clock and helper checks passed.');
  }finally{child?.kill()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
