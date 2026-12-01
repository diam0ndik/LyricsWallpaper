const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const inProject = fs.existsSync(path.join(__dirname,'original','index.html'));
const folder = inProject ? path.resolve(__dirname,'..') : path.join(__dirname,'Kinetic-Lyrics-Line-Sync');
const projectFolder = path.join(folder, 'Kinetic-Lyrics-Line-Sync');
const html = fs.readFileSync(path.join(projectFolder, 'index.html'), 'utf8');
const project = JSON.parse(fs.readFileSync(path.join(projectFolder, 'project.json'), 'utf8'));
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const token = script.match(/BRIDGE_TOKEN='([a-f0-9]+)'/)[1];
assert(!project.workshopid && project.general.supportsaudioprocessing);
assert(!project.general.properties.provider);
assert(fs.existsSync(path.join(projectFolder, project.preview)));
new vm.Script(script);
new vm.Script(fs.readFileSync(path.join(folder, 'bridge.cjs'), 'utf8'));
assert(!html.includes('sl_sk_'));
if (!process.argv.includes('--live')) {
  const creditBox = {children:[],replaceChildren(){this.children=[]},append(child){this.children.push(child)}};
  const browser = vm.createContext({S:{},$:()=>creditBox,document:{createElement:()=>({})}});
  vm.runInContext(script.slice(script.indexOf('const CREDIT_LABELS='),script.indexOf('async function bridgeRequest')),browser);
  browser.renderLyricsCredit({source:'spicy_lyrics',uploader:{username:'Example contributor',url:'https://spicylyrics.org/uid/123'}});
  assert.equal(creditBox.children.at(-1).href,'https://spicylyrics.org/uid/123');
  browser.renderLyricsCredit({source:'apple_music'});
  assert.equal(creditBox.children.join(''),'Lyrics: Apple Music');
  browser.renderLyricsCredit(null);
  assert(creditBox.hidden);
  vm.runInContext(script.slice(script.indexOf('function wordTimes'),script.indexOf('function fallOut')),browser);
  const timed=browser.timingForLine({t:2,end:4,cues:[[0,2.1],[3,2.31],[5,3.05],[10,2.55],[13,2.81]]},['Hello','world','(oh','yeah)']);
  assert.deepEqual(Array.from(timed.times),[2.1,3.05,2.55,2.81]);
  assert.equal(JSON.stringify(timed.syllables[0]),JSON.stringify([{text:'Hel',t:2.1},{text:'lo',t:2.31}]));
  assert.equal(timed.syllables[1],undefined);
  const lineOnly=browser.timingForLine({t:10,end:11},['one','two','three'],{t:14});
  const early=lineOnly.times;
  assert(early[0]===10&&early[0]<early[1]&&early[1]<early[2]&&early[2]<11);
  assert.equal(lineOnly.syllables.length,0);
  const cjk=browser.timingForLine({t:2,cues:[[0,2],[1,2.2],[2,2.8]]},['今日','は']);
  assert.deepEqual(Array.from(cjk.times),[2,2.8]);
  assert.equal(JSON.stringify(cjk.syllables[0]),JSON.stringify([{text:'今',t:2},{text:'日',t:2.2}]));
  const revealStart=script.indexOf('  let hot=null;for(const s of c.spans)');
  const revealEnd=script.indexOf('\n}\nrequestAnimationFrame(frame);',revealStart);
  const reveal=vm.runInContext('(c,p)=>{'+script.slice(revealStart,revealEnd)+'}',browser);
  const mark=t=>{
    const active=new Set();
    return {t,active,el:{classList:{add:key=>active.add(key),remove:key=>active.delete(key),toggle:(key,on)=>on?active.add(key):active.delete(key)}}};
  };
  const word=mark(2.1);
  word.syllables=Array.from(timed.syllables[0],part=>mark(part.t));
  const syllableContext={spans:[word],noHot:true};
  reveal(syllableContext,2.1);
  assert(word.syllables[0].active.has('sung')&&!word.syllables[1].active.has('sung'));
  reveal(syllableContext,2.31);
  assert(word.syllables[1].active.has('sung'));
  reveal(syllableContext,2.2);
  assert(!word.syllables[1].active.has('sung'));
  for (const times of [[2.1,3.05],Array.from(early)]) {
    const spans=times.map(mark);
    const context={spans,noHot:true};
    reveal(context,times[0]);
    assert(spans[0].active.has('on')&&!spans[1].active.has('on'));
    reveal(context,times[1]);
    assert(spans[1].active.has('on'));
  }
  vm.runInContext(script.slice(script.indexOf('function timestampedPosition'),script.indexOf('function startWindowsMediaFallback'))+
    script.slice(script.indexOf('function vocalLanes'),script.indexOf('function supportVocalNode')),browser);
  const media={position:10,duration:20,playing:true,rate:1.5,updatedAt:1000};
  assert.equal(browser.timestampedPosition(media,1900).position,11.35);
  assert.equal(browser.timestampedPosition({...media,playing:false},1900).position,10);
  assert.equal(browser.timestampedPosition({...media,position:23},1900),null);
  assert.equal(browser.timestampedPosition({...media,updatedAt:4000},1900),null);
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
  clock=readWindowsClock(clock,report(180,180000),t0+180050,180050);
  clock=readWindowsClock(clock,report(180,180900),t0+181200,181200);
  assert(Math.abs(clockPosition(clock,181200)-181.2)<.1);
  clock=readWindowsClock(clock,report(182,182000,false),t0+182300,182300);
  assert.equal(clockPosition(clock,186100),182);
  clock=readWindowsClock(clock,report(182,186000),t0+186100,186100);
  assert.equal(clockPosition(clock,186100),182.1);
  clock=readWindowsClock(clock,report(40,187000),t0+187300,187300);
  assert.equal(clockPosition(clock,187300),40.3);
  clock=readWindowsClock(clock,report(42.15,189000),t0+189050,189050);
  assert(Math.abs(clockPosition(clock,189050)-42.05)<.001);
  assert(Math.abs(clockPosition(clock,190050)-43.2)<.001);
  const plan=browser.prepareSupportVocals([{t:2,end:4,text:'First'},{t:3.5,end:4.5,text:'Second'}],
    [{t:2.55,end:5.5,text:'Background',cues:[[0,2.55],[5,4.81]]}]);
  const active=p=>Array.from(browser.activeSupportVocals(plan.groups,p),group=>group.line.text);
  assert.deepEqual(active(3.49),['First','Background']);
  assert.deepEqual(active(3.5),['First','Second','Background']);
  assert.deepEqual(active(4),['Second','Background']);
  assert.deepEqual(active(5.5),[]);
  assert.deepEqual(active(3.8),['First','Second','Background']);
  assert.deepEqual(Array.from(plan.groups,group=>[group.lane,group.lanes]),[[0,2],[1,2],[0,1]]);
  const example=browser.prepareSupportVocals([{t:65.166,end:67.577,text:'Lead'},{t:68.089,end:70.03,text:'Next'}],
    [{t:67.203,end:68.613,text:'Echo'}]);
  assert.equal(example.shared.size,0);
  assert.equal(example.groups.length,1);
  assert.equal(example.reserve.size,2);
  const layer={children:[],isConnected:true,append(el){this.children.push(el);el.parent=this}};
  browser.$=()=>layer;
  browser.VIS={main:true};
  browser.tokenize=text=>text.split(/\s+/);
  browser.CJK=/[日]/;
  browser.hashStr=text=>text.length*1137;
  browser.document.createElement=()=>({
    children:[],appendChild(node){this.children.push(node)},append(node){this.children.push(node)},
    isConnected:true,clientHeight:150,scrollHeight:100,
    remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this)},
    style:{setProperty(key,value){this[key]=value}},
    classList:{toggle(mark,on){this[mark]=on},add(mark){this[mark]=true},remove(mark){this[mark]=false}},
  });
  browser.S.layoutSig='test';
  browser.S.lines=plan.lines;
  browser.S.supportVocals=plan;
  vm.runInContext(script.slice(script.indexOf('function supportVocalNode'),script.indexOf('const keyHash=')),browser);
  browser.renderSupportVocals(3.49);
  const firstLead=layer.children[0];
  browser.renderSupportVocals(3.8);
  assert.equal(layer.children[0],firstLead);
  assert.equal(layer.children.length,3);
  assert.match(firstLead.children[0].children[0].className,/f-(serif|cond|impact|black)/);
  assert.notEqual(firstLead.style['--voice-top'],layer.children[2].style['--voice-top']);
  const backing=layer.children[1];
  assert.equal(backing.className,'support-vocal support-backing');
  assert.equal(backing.style['--voice-size'],'0.067');
  const backingWord=backing.children[0].children[0];
  assert(['voice-rise','voice-swing','voice-pop'].some(effect=>backingWord.classList[effect]));
  assert(backingWord.classList.hot);
  assert(!firstLead.children[0].children[0].classList.hot);
  browser.renderSupportVocals(4.81);
  assert.equal(layer.children.length,1);
  assert.equal(backing.children[0].children[0].children[1].classList.sung,true);
  browser.renderSupportVocals(5.5);
  assert.equal(layer.children.length,0);
  browser.renderSupportVocals(3.8);
  assert.equal(layer.children.length,3);
  assert.equal(layer.children[2].children[0].children[0].children[1].classList.sung,false);
  const world={
    children:[],style:{},
    append(el){this.children.push(el);el.parent=this},
    replaceChildren(){this.children=[]},
  };
  browser.$=id=>id==='drift-world'?world:layer;
  browser.place=()=>{};
  browser.camOn=()=>true;
  browser.hashStr=vm.runInContext(/^const hashStr=(.*);$/m.exec(script)[1],browser);
  Object.assign(browser.S,{title:'Test',camMode:'drift',scene:{x:0,y:0,w:1600,h:900},lines:[
    {t:1,end:2.6,text:'First panel'},
    {t:3,end:4.4,text:'Overlap one'},
    {t:3.8,end:5.5,text:'Overlap two'},
    {t:6,end:7,text:'Final panel'},
  ]});
  browser.S.supportVocals=browser.prepareSupportVocals(browser.S.lines,[]);
  const firstPanel=browser.beginDriftPage(0,1);
  browser.tickDrift(2.85);
  assert.notEqual(world.style.transform,'translate3d(0px,0px,0)');
  assert(+firstPanel.ink.style.opacity<1&&+firstPanel.ink.style.opacity>.22);
  assert(firstPanel.ink.classList['drift-receding']);
  const overlapPanel=browser.beginDriftPage(1,3);
  assert.equal(world.children[0],firstPanel.el);
  assert.equal(world.children[1],overlapPanel.el);
  browser.tickDrift(3.35);
  assert(+firstPanel.ink.style.opacity>0&&+firstPanel.ink.style.opacity<=.22);
  const firstFocus=browser.driftPageView(overlapPanel,3.8);
  assert.equal(browser.beginDriftPage(2,3.8),overlapPanel);
  browser.tickDrift(3.9);
  assert(!world.children.includes(firstPanel.el));
  assert.deepEqual(browser.driftPageView(overlapPanel,3.8),firstFocus);
  const secondFocus=browser.driftPageView(overlapPanel,4.4);
  assert(Math.hypot(secondFocus.x-firstFocus.x,secondFocus.y-firstFocus.y)>1);
  browser.renderSupportVocals(4);
  assert.equal(overlapPanel.voices.children.length,2);
  assert(overlapPanel.ink.style.opacity===undefined||+overlapPanel.ink.style.opacity===1);
  browser.tickDrift(5.85);
  const finalPanel=browser.beginDriftPage(3,6);
  assert.equal(world.children[1],finalPanel.el);
  browser.tickDrift(6.9);
  assert.deepEqual(world.children,[finalPanel.el]);
  assert.equal(browser.beginDriftPage(0,1).point.x,0);
  assert.equal(world.children.length,1);
  const seenDirections=new Set();
  let lastDirection;
  const forward=vm.runInContext('DRIFT_DIRECTIONS[driftHeading()]',browser);
  for(let i=0;i<20;i++){
    const direction=browser.driftDirection('Line '+i,i,lastDirection);
    assert(direction[0]*forward[0]+direction[1]*forward[1]>0);
    if(lastDirection)assert(direction[0]*lastDirection[0]+direction[1]*lastDirection[1]>0);
    seenDirections.add(direction.join(','));
    lastDirection=direction;
  }
  assert(seenDirections.size>=3);
  assert(browser.smoothDrift(.01)<.00002);
  assert(1-browser.smoothDrift(.99)<.00002);
  // The actual API intervals around 2:40 of the reported track reuse lane 0.
  browser.clearDrift();
  browser.S.title='Буду твоим пёсиком';
  browser.S.lines=[
    {t:155.332,end:158.041,text:'Before'},
    {t:158.091,end:160.915,text:'A'},
    {t:160.624,end:165.744,text:'B'},
    {t:160.968,end:163.721,text:'C'},
    {t:163.739,end:166.604,text:'D'},
    {t:166.629,end:169.373,text:'After'},
  ];
  browser.S.supportVocals=browser.prepareSupportVocals(browser.S.lines,[]);
  assert.deepEqual(Array.from(browser.S.supportVocals.leadGroups.values(),group=>group.lane),[0,1,0,0]);
  const axis=vm.runInContext('DRIFT_DIRECTIONS[driftHeading()]',browser);
  browser.beginDriftPage(0,155.332);
  let index=0,previousProjection=-Infinity,previousSpeed=0;
  let shared;
  for(let n=0;n<750;n++){
    const time=155.332+n*.016;
    while((browser.S.lines[index+1]?.t??Infinity)<=time){
      index++;
      const page=browser.beginDriftPage(index,time);
      if(index===1)shared=page;
      if(index>=2&&index<=4)assert.equal(page,shared);
    }
    browser.tickDrift(time);
    const coords=/translate3d\(([^,]+)px,([^,]+)px/.exec(world.style.transform);
    const projection=-Number(coords[1])*axis[0]/1600-Number(coords[2])*axis[1]/900;
    assert(projection>=previousProjection-1e-8,'Camera must not reverse in the reported passage');
    const speed=n?(projection-previousProjection)/.016:0;
    if(index>=1&&index<=4&&time>158.7&&time<166.15){
      assert(Math.abs(speed-previousSpeed)<.04,'A recycled lane must not jerk the camera');
    }
    previousProjection=projection;
    previousSpeed=speed;
  }
  const full={point:{x:0,y:0},bounds:{x0:0,y0:0,x1:1600,y1:900}};
  assert.equal(browser.driftClearance(full,full,browser.S.scene),null);
  const prep = vm.createContext({tokenize:text=>text.split(/\s+/)});
  vm.runInContext(script.slice(script.indexOf('function prepLines'),script.indexOf('const clean=')),prep);
  const text = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen';
  const close = prep.prepLines([{t:1,text},{t:1.2,text:'Second'}]);
  assert.equal(close.length,2);
  assert.equal(close[0].text,text);
  assert.equal(close[1].t,1.2);
}

async function main() {
  const live = process.argv.includes('--live');
  if (!live) {
    let status;
    let requests=0;
    const state={artist:'Test artist',title:'Test title',dur:120,cache:new Map(),reqId:0};
    const browser=vm.createContext({
      S:state,hashStr:()=>12345,setTimeout:resolve=>resolve(),
      localStorage:{getItem:()=>null},document:{querySelector:()=>null},
      resetSync(){},renderLyricsCredit(){},prepareSupportVocals(){return []},status(message){status=message},
      CREDIT_LABELS:{spotify:'Spotify'},prepLines:lines=>lines,DG:{begin(){},chose(){}},
      async requestLyrics(meta){requests++;assert.equal(meta.duration,120);return {lines:[{t:0.5,text:'Rendered lyric'}],duration:120,credit:{source:'spotify'}}},
    });
    vm.runInContext(script.slice(script.indexOf('const keyHash='),script.indexOf('/* ---------- sync diagnostics')),browser);
    await browser.fetchLyrics();
    assert.equal(requests,1);
    assert.equal(status,'Spotify · line sync');
    assert.equal(state.lines[0].text,'Rendered lyric');
    await browser.fetchLyrics();
    assert.equal(requests,1);
  }
  const useExisting = process.argv.includes('--installed');
  const env = {...process.env};
  if (!live) env.SPICY_LYRICS_SECRET_KEY = 'sl_sk_testing';
  const args = live ? [] : ['--require',path.join(__dirname,'mock-upstream.cjs')];
  const bridge = path.join(folder, 'bridge.cjs');
  const isolated = path.join(folder, '.bridge-test.cjs');
  const port = useExisting || live ? 38473 : 38474;
  if (!live) fs.writeFileSync(isolated, fs.readFileSync(bridge, 'utf8').replace('PORT = 38473', 'PORT = '+port));
  const child = useExisting ? null : spawn(process.execPath,[...args,live?bridge:isolated],{env});
  try {
    if (child) {
      const [ready] = await Promise.race([
      once(child.stdout,'data'),
      once(child,'exit').then(([code])=>{throw new Error('helper exited with '+code)}),
      ]);
      assert.match(String(ready),/ready/);
    }
    const base = 'http://127.0.0.1:'+port+'/now-playing?';
    const headers = {origin:'null','X-Kinetic-Lyrics':token};
    if (live) {
      const browser=vm.createContext({});
      vm.runInContext(script.slice(script.indexOf('const CJK='),script.indexOf('function fallOut'))+
        script.slice(script.indexOf('function timingForLine'),script.indexOf('function fillTimedWord')),browser);
      for (const [title,artist,album,duration] of [
        ['Bad Romance','Lady Gaga','','294'],
        ['Беспечный рыцарь тьмы','Пошлая Молли','PAYCHECK','233.828'],
        ['Дом Периньон','Пошлая Молли, Элджей','Дом Периньон','174.842'],
        ["World's A Fuck",'Sematary','The Wagoner EP','178.817'],
        ['все хотят меня','gotlibgotlibgotlib','','118.285'],
      ]) {
        const response = await fetch(base+new URLSearchParams({title,artist,album,duration}),{headers});
        const data = await response.json();
        const syllableWords=data.lines?.reduce((count,line,i)=>count+browser.timingForLine(line,browser.tokenize(line.text),data.lines[i+1]).syllables.filter(Boolean).length,0);
        const overlapping=data.lines?.filter((line,i)=>line.end>data.lines[i+1]?.t).length;
        console.log(JSON.stringify({title,http:response.status,reason:data.reason,error:data.error,lines:data.lines?.filter(line=>line.text).length,syllableWords,background:data.background?.length,overlapping,source:data.credit?.source}));
        if (!response.ok || !data.lines?.some(line=>line.text)) process.exitCode = 1;
        if (title==='Bad Romance' && !syllableWords) process.exitCode = 1;
        if (title==='все хотят меня') {
          const first=data.lines.find(line=>line.t>=65&&line.t<66);
          const next=data.lines.find(line=>line.t>=68&&line.t<69);
          const bg=data.background.find(line=>line.t>=67&&line.t<68);
          console.log(JSON.stringify({leadEnd:first?.end,nextStart:next?.t,backingEnd:bg?.end}));
          if (!(first?.end<next?.t&&bg?.end>next?.t)) process.exitCode=1;
        }
      }
      return;
    }

    const preflight = await fetch(base,{method:'OPTIONS',headers:{origin:'null'}});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),'null');
    assert.equal((await fetch(base,{headers:{origin:'null'}})).status,403);
    assert.equal((await fetch('http://127.0.0.1:'+port+'/media',{headers:{origin:'null'}})).status,403);
    assert.equal((await fetch(base,{headers:{...headers,origin:'https://another-site.example'}})).status,403);
    const get = title => fetch(base+new URLSearchParams({title,artist:'Test artist',album:'Test album',duration:'123.4'}),{headers}).then(r=>r.json());
    const line = await get('Line');
    assert.deepEqual(line.lines,[{t:0.5,text:'One whole line',end:1.6},{t:1.75,text:'Second line',end:3},{t:3,text:'',inst:true}]);
    assert.deepEqual(line.credit,{source:'spotify'});
    const syllable = await get('Syllable');
    assert.deepEqual(syllable.lines,[
      {t:2,text:'Hello world',end:4,cues:[[0,2.1],[3,2.31],[5,3.05]]},
      {t:3.5,text:'Another',end:4.5,cues:[[0,3.5]]},
      {t:4.5,text:'',inst:true},
    ]);
    assert.deepEqual(syllable.background,[{t:2.55,text:'oh yeah',end:5.5,cues:[[0,2.55],[2,4.81]]}]);
    assert.equal(syllable.credit.uploader.username,'Example contributor');
    assert.equal(syllable.credit.maker.username,'Example maker');
    assert.equal((await get('Static')).reason,'no_sync');
    assert.equal((await get('Likely')).reason,'no_match');
    const getRussian = title => fetch(base+new URLSearchParams({title,artist:'Пошлая Молли, Элджей',album:'Test album',duration:'123.4'}),{headers}).then(r=>r.json());
    assert.deepEqual((await getRussian('Тест кириллицы')).lines,line.lines);
    assert.equal((await getRussian('Тест кавера')).reason,'no_match');
    assert.equal((await getRussian('Тест версии')).reason,'no_match');
    assert.equal((await getRussian('Тест двух релизов')).reason,'no_match');
    assert.equal((await get('Auth')).error,'api_auth');
    assert.equal((await get('Limit')).error,'api_limit');
    console.log('Passed: project and script validation, line times, attribution, local HTTP, CORS, track matching, both sync formats, static lyrics, and upstream errors.');
  } finally { child?.kill(); }
}
main().catch(error=>{console.error(error);process.exitCode=1});
