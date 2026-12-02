const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const bundledSource = path.join(__dirname, 'original');
const inProject = fs.existsSync(path.join(bundledSource, 'index.html'));
const source = inProject ? bundledSource : 'E:/SteamLibrary/steamapps/workshop/content/431960/3837239839';
const out = inProject ? path.resolve(__dirname, '..') : path.join(__dirname, 'Kinetic-Lyrics-Line-Sync');
const projectDir = path.join(out, 'Kinetic-Lyrics-Line-Sync');
fs.mkdirSync(projectDir, { recursive: true });

let html = fs.readFileSync(path.join(source, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const localIndex = path.join(projectDir, 'index.html');
const installedToken = inProject && fs.existsSync(localIndex)
  ? /BRIDGE_TOKEN='([a-f0-9]{48})'/.exec(fs.readFileSync(localIndex, 'utf8'))?.[1]
  : null;
const token = process.env.KINETIC_LOCAL_TOKEN || installedToken || crypto.randomBytes(24).toString('hex');
if (!/^[a-f0-9]{48}$/.test(token)) throw new Error('Invalid local connection token');
function replace(from, to) {
  if (!html.includes(from)) throw new Error('Missing source anchor: ' + from);
  html = html.replace(from, to);
}
function replaceBlock(start, end, to = '') {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first + start.length);
  if (first < 0 || last < 0) throw new Error('Missing source block: ' + start);
  html = html.slice(0, first) + to + html.slice(last);
}

replace('<title>Kinetic Lyrics</title>', '<title>Kinetic Lyrics — Line Sync</title>');
replace('</style>', `html.hide-sync-controls #hud #sync,html.hide-lyrics-status #hud #status{display:none}
#lyricCredit{position:absolute;z-index:15;bottom:2vh;left:50%;transform:translateX(-50%);max-width:90vw;
  padding:.25em .6em;border-radius:4px;background:rgba(0,0,0,.68);color:#fff;font:12px "Segoe UI",sans-serif;text-align:center;pointer-events:auto}
#lyricCredit a{color:inherit;text-decoration:underline}
.browser-player #lyricCredit{background:rgba(0,0,0,.24);color:rgba(255,255,255,.62);font-size:11px}
.browser-player #lyricCredit:hover,.browser-player #lyricCredit:focus-within{color:#fff;background:rgba(0,0,0,.62)}
#browser-panel[hidden]{display:none}
#browser-panel{position:fixed;z-index:25;right:clamp(12px,3vw,48px);bottom:clamp(12px,4vh,48px);
  display:flex;flex-direction:column;align-items:flex-end;gap:8px;color:#f4f1ea;font:14px/1.35 "Segoe UI",sans-serif}
#browser-panel summary,#browser-panel button,#browser-panel ::file-selector-button{cursor:pointer;
  color:inherit;background:#262631;border:1px solid #52515d;border-radius:6px;padding:6px 10px;font:inherit}
#browser-panel summary{display:grid;place-items:center;list-style:none;width:34px;height:34px;padding:0;
  color:rgba(244,241,234,.48);background:rgba(25,25,35,.23);border-color:rgba(244,241,234,.10);
  font:20px/1 "Segoe UI Symbol",sans-serif;transition:color .18s,background .18s,border-color .18s}
#browser-panel summary:hover,#browser-panel summary:focus-visible,#browser-panel[open] summary{
  color:#f4f1ea;background:rgba(30,30,39,.86);border-color:#52515d}
#browser-panel summary::-webkit-details-marker{display:none}
#browser-panel summary:focus-visible,#browser-panel :focus-visible{outline:2px solid var(--accent)}
#browser-panel .browser-controls{position:absolute;right:0;bottom:calc(100% + 8px);box-sizing:border-box;
  width:min(420px,calc(100vw - 32px));max-height:72vh;overflow:auto;display:grid;gap:12px;
  padding:15px;background:rgba(23,23,30,.94);border:1px solid #52515d;border-radius:10px;box-shadow:0 12px 40px #0007}
#browser-panel[open] .browser-controls{animation:browser-controls-in .18s ease-out}
#browser-panel:not([open]) .browser-controls{display:none}
@keyframes browser-controls-in{from{transform:translateX(12px);opacity:0}to{transform:none;opacity:1}}
#browser-panel label{display:grid;gap:5px}
#browser-panel input,#browser-panel audio{width:100%;font:inherit}
#browser-panel output{font-size:12px;overflow-wrap:anywhere}
#browser-panel #sync,#browser-panel #status{position:static;transform:none;opacity:1;pointer-events:auto}
#browser-panel #sync{flex-wrap:wrap}
@media(max-width:450px){#browser-panel #sync{gap:4px}#browser-panel #sync button{padding-inline:6px}}
#browser-panel #status{font:12px/1.3 "Segoe UI",sans-serif;letter-spacing:normal;text-transform:none;color:#b8b7c1;margin-top:8px}
@media(prefers-reduced-motion:reduce){#browser-panel[open] .browser-controls{animation:none}}
.spicy-overlap .box{overflow:hidden}
.spicy-overlap{transform:var(--overlap-exit-transform,none)}
html.s3 .spicy-overlap{transform:none}
@media(prefers-reduced-motion:reduce){.spicy-overlap{transform:none}}
.spicy-adlib{pointer-events:none}
.spicy-adlib-word{display:inline-block;opacity:0}
.spicy-adlib-word.on{opacity:1;animation:adlib-word-in .24s cubic-bezier(.15,.82,.22,1) both}
.spicy-adlib-word.hot,.spicy-adlib .syllable.hot{color:var(--accent);text-shadow:0 0 .24em currentColor}
.syllable{display:inline-block;opacity:0;text-shadow:none}
.syllable.on{opacity:1;animation:syllable-in .12s ease-out both}
.syllable.hot{text-shadow:0 0 var(--glow,.12em) color-mix(in srgb,var(--accent) 70%,transparent)}
#ribbon .syllable{opacity:1}
#ribbon .rl.cur .syllable:not(.on){opacity:.25}
#ribbon .rl.cur .syllable.hot{color:var(--accent)}
@keyframes syllable-in{from{opacity:0;transform:translateY(.075em)}to{opacity:1;transform:none}}
html.s3 .syllable.on{animation:none}
@keyframes adlib-word-in{
  0%{opacity:.15;transform:translateY(.32em) rotate(-5deg) scale(.8)}
  70%{opacity:1;transform:translateY(-.04em) scale(1.05)}
  100%{opacity:1;transform:none}
}
@media(prefers-reduced-motion:reduce){.spicy-adlib-word.on,.syllable.on{animation:none}}
</style>`);
replace('<div id="dbg"></div>', `<div id="lyricCredit" hidden></div>
<details id="browser-panel" hidden>
  <summary aria-label="Настройки" title="Настройки"><span aria-hidden="true">&#9881;&#65038;</span></summary>
  <div class="browser-controls">
    <label>Аудиофайл<input id="local-track-input" type="file" accept="audio/*,.mp3,.ogg,.opus,.flac,.wav,.m4a,.aac"></label>
    <label>Текст TTML<input id="local-ttml-input" type="file" accept=".ttml,.xml,application/ttml+xml,application/xml"></label>
    <audio id="local-audio" controls preload="metadata" hidden></audio>
    <button id="system-track" type="button">Вернуться к плееру Windows</button>
    <output id="local-file-status" aria-live="polite">Источник: Windows</output>
    <div id="browser-sync"></div>
  </div>
</details><div id="dbg"></div>`);
replaceBlock('function parseLRC(txt){', 'function prepLines(lines){');
replaceBlock('/* penalise lyric files', 'function scoreCand');
replaceBlock('/* LRCLIB "lyricsfile"', 'const HID=', fs.readFileSync(path.join(__dirname,'wallpaper-lyrics.js'),'utf8').replace('__BRIDGE_TOKEN__',token)+'\n');
replace('const HID=', 'const keyHash=key=>hashStr(String(key)).toString(36);\nconst HID=');
replace('const HID=', fs.readFileSync(path.join(__dirname,'overlapping-lyrics.js'),'utf8')+'\nconst HID=');
replace('const HID=', fs.readFileSync(path.join(__dirname,'browser-player.js'),'utf8')+'\nconst HID=');
replaceBlock('async function fetchLyrics(){', '/* ---------- sync diagnostics', fs.readFileSync(path.join(__dirname,'fetch-lyrics.js'),'utf8')+'\n');

replace('L0.t-pv.t<.35)', 'L0.t-pv.t<.35&&!(pv.end>L0.t))');
replace('pv.text=pv.text+\' \'+L0.text;', `if(pv.sy||L0.sy)pv.sy=(pv.sy||tokenize(pv.text).map(()=>null)).concat(L0.sy||tokenize(L0.text).map(()=>null));
      pv.text=pv.text+' '+L0.text;`);
replace("if(rest){L.text=rest;L.adlib=ad.join(' · ');if(L.wt)L.wt=null}else{L.text=ad.join(' ');L.adlibOnly=true}",
  "if(rest){Object.assign(L,mainSpicyTiming(L,rest));L.text=rest;L.adlib=ad.join(' · ')}else{L.text=ad.join(' ');L.sy=null;L.adlibOnly=true}");
replace('out.push({...L,text:w.slice(0,h)', 'out.push({...L,end:Math.min(L.end??tMid,tMid),text:w.slice(0,h)');
replace('L.wt.slice(0,h):null});', 'L.wt.slice(0,h):null,sy:L.sy?.slice(0,h)});');
replace('L.wt.slice(h):null,adlib:null', 'L.wt.slice(h):null,sy:L.sy?.slice(h),adlib:null');
replace('function compFlow(words){\n  const bigF=pick([\'f-cond\',\'f-black\',\'f-impact\']),smF=pick([\'f-serif\',\'f-mono\']),maxW=W*.84;',
  'function compFlow(words,fontPair){\n  const [bigF,smF]=fontPair||[pick([\'f-cond\',\'f-black\',\'f-impact\']),pick([\'f-serif\',\'f-mono\'])],maxW=W*.84;');
replace('function compose(words){const R0=streamOn()&&S.idx>=0?S.scene:(S.region||S.scene);', 'function compose(words,localRect,fontPair){const scrolling=!localRect&&streamOn()&&S.idx>=0;const R0=localRect||(scrolling?S.scene:S.region||S.scene);');
replace('(streamOn()&&S.idx>=0?compStream(words):declutter(composeOne(words),words))', '(localRect?compFlow(words,fontPair):scrolling?compStream(words):declutter(composeOne(words),words))');
replace("if(camEff()==='follow'&&camOn()&&words.length>=4", "if(!localRect&&camEff()==='follow'&&camOn()&&words.length>=4");
replace("if(camEff()==='stream'&&camOn()&&S.lastComp!=='stream')", "if(!localRect&&camEff()==='stream'&&camOn()&&S.lastComp!=='stream')");
replace('function build(words,times,lineT,lineDur,custom){', `function build(words,times,lineT,lineDur,custom,localRect,fontPair,syllables){
  if(syllables)times=times.map((time,i)=>syllables[i]?.[0].t??time);`);
replace("const g=document.createElement('div');g.className='grp';", "const g=document.createElement('div');g.className=localRect?'grp spicy-overlap':'grp';");
replace('units:custom}]:compose(words),U=', 'units:custom}]:compose(words,localRect,fontPair),U=');
replace('let th=pickTheme();', "let th=localRect?'fade':pickTheme();");
replace("sp.className='ws';sp.textContent=words[id];el.appendChild(sp);", "sp.className='ws';const word=renderSpicyWord(sp,words[id],times[id],syllables?.[id]);el.appendChild(sp);");
replace('spans.push({el:sp,t:times[id],w:words[id],i:id,next:times[id+1]??null})', 'spans.push({...word,w:words[id],i:id,next:times[id+1]??null})');
replace("el.querySelectorAll('.ws')){const txt=sp.textContent", "el.querySelectorAll('.ws:not(.has-syllables)')){const txt=sp.textContent");
replace('S.cur=build(words,times,t0,i>=0&&S.lines[i+1]?S.lines[i+1].t-t0:0);',
  'S.cur=build(words,times,t0,i>=0&&S.lines[i+1]?S.lines[i+1].t-t0:0,null,null,null,i>=0?S.lines[i].sy:null);');
replace('if(S.dive){const d=S.dive;', 'if(!localRect&&S.dive){const d=S.dive;');
replace('if(!S.low&&lineDur>1.2&&scn', 'if(!localRect&&!S.low&&lineDur>1.2&&scn');
replace("const follow=camEff()==='follow'&&S.followZ>0;", "const follow=!localRect&&camEff()==='follow'&&S.followZ>0;");
replace("if(camOn()&&!follow&&(S.camMode", "if(!localRect&&camOn()&&!follow&&(S.camMode");
replace('if(journey()&&S.canvasMove)canvasArrange(C);', 'if(!localRect&&journey()&&S.canvasMove)canvasArrange(C);');
replace('if(streamOn()&&S.pathLine)pathArrange(C);', 'if(!localRect&&streamOn()&&S.pathLine)pathArrange(C);');
replace("  crumb('L');\n  S.carryFrom=", `  crumb('L');
  if(spicyOverlapSlots()?.has(S.lines[i])){
    if(S.cur){
      S.cur.noCanvas=true;retire(S.cur);
      streamClear();canvasClear();
    }
    S.cur=null;S.carryFrom=null;S.idx=i;
    return;
  }
  S.carryFrom=`);
replace('function addAdlib(c,text,t0){', 'function addAdlib(c,text,t0,host){');
replace('const sc=S.scene,cam=c.P[0].cam,el=', 'const sc=c.noCanvas&&!host?c.P[0].scr:S.scene,cam=c.P[0].cam,el=');
replace("el.style.transition='opacity .6s .3s';cam.appendChild(el);", "el.style.transition='opacity .6s .3s';if(host){el.style.left=sc.x+'px';el.style.top=sc.y+'px'}(host||cam).appendChild(el);");
replace('requestAnimationFrame(()=>el.style.opacity=.55);', 'requestAnimationFrame(()=>el.style.opacity=.55);\n  return el;');
replace("  if(VIS.ribbon)ribTick(p);", "  const overlap=updateSpicyOverlaps(p);\n  updateSpicyAdlibs(p,overlap||S.cur);\n  if(VIS.ribbon)ribTick(p);");
replace('if(S.lines[k].t<=p+((k===0||(S.lines[k-1]&&S.lines[k].t-S.lines[k-1].t>lead*2.5))?lead:0))',
  'if(p>=spicyLineStart(S.lines[k],S.lines[k-1],lead))');
replace('if(i!==S.idx){S.idx=i;if(VIS.main)',
  'if(i!==S.idx){if(S.cur?.spans.some(s=>s.syllables))drawSpicyVoice(S.cur,p,false,false);S.idx=i;if(VIS.main)');
replace("if(!S.clockMode){S.clockMode=true;", "if(!S.clockMode){updateSpicyOverlaps(NaN);updateSpicyAdlibs(NaN,null);S.clockMode=true;");
replace("if(L&&L.text&&!ok){", "if(L&&L.text&&!spicyOverlapSlots()?.has(L)&&!ok){");
const drawStart = '  for(const u of c.U){if(u.lead==null)';
const drawEnd = '\n}\nrequestAnimationFrame(frame);';
const draw = html.slice(html.indexOf(drawStart),html.indexOf(drawEnd,html.indexOf(drawStart)))
  .replace('if(u.impact&&!c.flashed)', 'if(cameraFx&&u.impact&&!c.flashed)')
  .replace('if(on&&!s.fired&&!c.noHot)', 'if(cameraFx&&on&&!s.fired&&!c.noHot)')
  .replace('let hot=null;for(const s of c.spans){const on=p>=s.t,vis=p+.12>=s.t;', 'let hot=null,hotAt=-Infinity;for(const s of c.spans){const on=p>=s.t;')
  .replace("s.el.classList.toggle('on',vis);if(on&&(!hot||s.t>=hot.t))hot=s}", 'const target=tickSpicyWord(s,p,.12);if(target&&s.t>=hotAt){hot=target;hotAt=s.t}}')
  .replace("c.hot&&c.hot.el.classList.remove('hot');hot&&hot.el.classList.add('hot');", "c.hot?.classList.remove('hot');hot?.classList.add('hot');");
replaceBlock(drawStart,drawEnd,'  drawSpicyVoice(c,p,kickNow,true);\n}\nfunction drawSpicyVoice(c,p,kickNow,cameraFx){\n'+draw);
replace("const words=(L.text||'♪').split(/\\s+/).filter(Boolean);", "const words=tokenize(L.text||'♪');");
replace("if(j)el.appendChild(document.createTextNode(' '));const sp=document.createElement('span');sp.className='ws';sp.textContent=w;el.appendChild(sp);return{el:sp,t:times[j]}",
  "if(j&&!CJK.test(words[j-1]))el.appendChild(document.createTextNode(' '));const sp=document.createElement('span');sp.className='ws';el.appendChild(sp);return renderSpicyWord(sp,w,times[j],L.sy?.[j])");
replace("for(const sp of L.spans){const on=p>=sp.t;sp.el.classList.toggle('on',on);if(on)hot=sp}",
  "for(const sp of L.spans)hot=tickSpicyWord(sp,p)||hot;");
replace("Rb.hot&&Rb.hot.el.classList.remove('hot');hot&&hot.el.classList.add('hot');", "Rb.hot?.classList.remove('hot');hot?.classList.add('hot');");
replace("if(on){S.hidden=true;S.reqId++;S.lines=[];", "if(on){S.hidden=true;renderLyricsCredit(null);S.reqId++;S.lines=[];");
replace("S.pendTrack={lines:S.lines,src:S.src,at:now};S.reqId++;S.lines=[];", "S.pendTrack={lines:S.lines,src:S.src,credit:S.lyricCredit,at:now};renderLyricsCredit(null);S.reqId++;S.lines=[];");
html=html.replaceAll('S.lines=P.lines;S.src=P.src;S.idx=-99;status(S.src)', 'S.lines=P.lines;S.src=P.src;renderLyricsCredit(P.credit);S.idx=-99;status(S.src)');
replace("  const changed=title!==S.title||artist!==S.artist;", "  const changed=title!==S.title||artist!==S.artist||!!(album&&S.album&&album!==S.album);");
replace("  if(!changed)return;", "  if(!changed)return;\n  S.mediaClock=null;S.basePos=0;S.baseT=performance.now();");
replace("const rawPos=()=>baseClock()+(S.kCur||0);", "const rawPos=()=>browserAudio?browserAudio.currentTime:S.mediaClock?clockPosition(S.mediaClock,performance.now()):baseClock();");
replace('async function fetchMood(id){', 'async function fetchMood(id){\n  if(browserAudio)return;');
html=html.replaceAll('const img=new Image();img.onload=()=>{', 'const img=new Image();img.onload=()=>{\n    if(location.origin===BRIDGE_URL&&src!==S.thumb)return;');
replace('async function fetchLyrics(){', "async function fetchLyrics(){\n  if(browserAudio){const key=S.artist+'|'+S.title;S.reqId++;resetSync(key);S.hidden=HID.has(key);updHide();applyLocalLyrics();return}");
replace("(SY.enabled?SY.auto:0)", "(SY.enabled&&!S.mediaClock?SY.auto:0)");
replace("if(i<S.idx&&S.idx>=0", "if(!S.mediaClock&&i<S.idx&&S.idx>=0");
replace("  if(S.title)LC.del(S.artist+'|'+S.title);\n", '');
replaceBlock('  try{if(p.provider&&', '  try{if(p.showinfo)');
replace("window.wallpaperPropertyListener={applyUserProperties(p){\n", "window.wallpaperPropertyListener={applyUserProperties(p){\n  if(p.showsynccontrols)root.classList.toggle('hide-sync-controls',!p.showsynccontrols.value);\n  if(p.showlyricsstatus)root.classList.toggle('hide-lyrics-status',!p.showlyricsstatus.value);\n");
replace('try{if(p.camera)S.camMode=p.camera.value;}catch(e){}', "try{if(p.camera)S.camMode=p.camera.value==='drift'?'auto':p.camera.value;}catch(e){}");
replace("  if(idle){", "  const credit=$('lyricCredit');\n  credit.hidden=idle||!S.lyricCredit;\n  if(idle){");
replace("wallpaperRegisterMediaStatusListener(e=>{if(!e.enabled)", "wallpaperRegisterMediaStatusListener(e=>{S.mediaEnabled=e.enabled;if(!e.enabled)");
replace("wallpaperRegisterMediaPropertiesListener(e=>{try", "wallpaperRegisterMediaPropertiesListener(e=>{if(e?.title)S.nativeMediaAt=performance.now();try");
replace('if(window.wallpaperRegisterMediaPropertiesListener){', "if(window.wallpaperRegisterMediaPropertiesListener||location.origin===BRIDGE_URL){");
replace("  wallpaperRegisterMediaPlaybackListener(e=>{try{DG.ev('play',String(e&&e.state))}catch(x){}const pl=e.state===window.wallpaperMediaIntegration.PLAYBACK_PLAYING;", "  function applyPlayback(pl){");
replace("S.basePos=p;S.baseT=performance.now()});\n  wallpaperRegisterMediaTimelineListener(e=>{", `S.basePos=p;S.baseT=performance.now();setClockPlaying(pl)}
  wallpaperRegisterMediaPlaybackListener(e=>{
    const playing=e.state===window.wallpaperMediaIntegration.PLAYBACK_PLAYING;
    S.nativePlayback={playing,at:Date.now()};
    applyPlayback(playing);
  });
  function applyTimeline(e){`);
replaceBlock("    // Spotify reports whole seconds", "\n  });\n  if(window.wallpaperRegisterAudioListener)", `    const seek=!S.mediaClock||(!first&&(adv<-1.6||adv>dtR+2.2));
    S.mediaClock=readNativeClock(S.mediaClock,pos,now,S.playing,seek);
    if(seek){SY.last=-1;S.snaps=(S.snaps||0)+1}
`);
replace("  });\n  if(window.wallpaperRegisterAudioListener)", "  }\n  wallpaperRegisterMediaTimelineListener(e=>{if(e&&Number.isFinite(+e.position))S.nativeMediaAt=performance.now();if(!preciseMediaClock())applyTimeline(e)});\n  initBrowserPlayer(applyPlayback);\n  startWindowsMediaFallback(applyPlayback,applyTimeline);\n  if(window.wallpaperRegisterAudioListener)");
for(const name of ['Status','Properties','Thumbnail','Playback','Timeline']){
  replace('  wallpaperRegisterMedia'+name+'Listener(', '  window.wallpaperRegisterMedia'+name+'Listener?.(');
}
replaceBlock('// browser players (YouTube', 'function frame(now){');
replace('  try{stallCheck(now)}catch(e){}\n', '');
replaceBlock('  if(S.kLo!=null){', '  // idle -> clock');
replace('if(SY.enabled&&S.lines.length)calcSync()', 'if(SY.enabled&&!S.mediaClock&&S.lines.length)calcSync()');
replace('c.textContent=`clock ${pos().toFixed(2)}', "c.textContent=`clock ${preciseMediaClock()?'Windows':S.mediaClock?'native/holdover':'fallback'} ${pos().toFixed(2)}");
replace("  status('waiting for music…');", "  if(!S.title)status('waiting for music…');");
replace('title="show lyrics earlier"', 'title="Show this song’s lyrics earlier (saved per song)"');
replace('title="show lyrics later"', 'title="Show this song’s lyrics later (saved per song)"');
replace('data-d="0" title="reset"', 'data-d="0" title="Reset this song’s offset"');
const originalHudBottom='var(--rh)*(.036 + var(--hudlift,0))';
if(html.split(originalHudBottom).length!==4)throw new Error('Unexpected base HUD positions');
html=html.replaceAll(originalHudBottom,'var(--hud-bottom)');
replace('</style>', `/* The Windows taskbar overlays the wallpaper viewport. */
#hud{--hud-bottom:calc(max(3.6%,var(--hud-minimum,0px)) + var(--rh)*var(--hudlift,0))}
html.wallpaper-host #hud{--hud-minimum:64px}
</style>`);
replace('\nlayout();\n', `
if(typeof window.wallpaperRegisterMediaPropertiesListener==='function'||typeof window.wallpaperRegisterAudioListener==='function')root.classList.add('wallpaper-host');
layout();
`);

fs.writeFileSync(path.join(projectDir,'index.html'),html);
if(!inProject)fs.copyFileSync(path.join(source,'preview.gif'),path.join(projectDir,'preview.gif'));
const project=JSON.parse(fs.readFileSync(path.join(source,'project.json'),'utf8'));
delete project.workshopid;
delete project.workshopurl;
delete project.general.properties.provider;
project.general.properties.showsynccontrols = {"index":41,"order":129,"text":"Показывать кнопки синхронизации","type":"bool","value":true};
project.general.properties.showlyricsstatus = {"index":43,"order":130,"text":"Показывать статус API текстов","type":"bool","value":true};
project.title='Kinetic Lyrics — Line Sync';
project.description='Kinetic Lyrics by Il-Kikkinu with its original visuals and word timing from the Spicy Lyrics API (Workshop item 3837239839).';
project.visibility='private';
fs.writeFileSync(path.join(projectDir,'project.json'),JSON.stringify(project,null,2)+'\n');
fs.writeFileSync(path.join(out,'bridge.cjs'),fs.readFileSync(path.join(__dirname,'bridge.cjs'),'utf8').replace('__BRIDGE_TOKEN__',token));
if(!inProject)for(const name of ['Start.cmd','Start.ps1','media.ps1','README.txt'])fs.copyFileSync(path.join(__dirname,name),path.join(out,name));
