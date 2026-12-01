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
replace('html.inv #stage,', 'html.inv #stage,html.inv #support-vocals,');
replace('</style>', `#lyricCredit{position:absolute;z-index:15;bottom:2vh;left:50%;transform:translateX(-50%);max-width:90vw;
  padding:.25em .6em;border-radius:4px;background:rgba(0,0,0,.68);color:#fff;font:12px "Segoe UI",sans-serif;text-align:center;pointer-events:auto}
#lyricCredit a{color:inherit;text-decoration:underline}
.u .lyric-syllable:not(.sung),#ribbon .rl.cur .lyric-syllable:not(.sung){opacity:0}
#drift-world,.drift-page,.drift-ink{position:absolute;inset:0;pointer-events:none}
#drift-world{will-change:transform}
.drift-ink{transition:translate .34s cubic-bezier(.22,1,.36,1)}
.drift-ink [data-drift-decoration]{filter:opacity(.38)}
.drift-receding [data-drift-decoration]{visibility:hidden}
.drift-receding .ws.hot{text-shadow:none}
.vocal-layer{position:absolute;overflow:hidden;pointer-events:none}
.support-vocal{position:absolute;left:7%;width:86%;top:var(--voice-top);height:var(--voice-height);
  display:grid;place-items:center;overflow:hidden;color:var(--text);text-align:center;
  font-size:clamp(13px,calc(var(--rh)*var(--voice-size)),128px);line-height:.99;letter-spacing:-.025em}
.support-backing{left:12%;width:76%}
.support-text{width:100%;text-wrap:balance;overflow-wrap:anywhere;transform:scale(var(--voice-fit,1))}
.support-word{display:inline-block;max-width:100%;transition:opacity .09s ease-out}
.support-word:not(.sung),.support-vocal .lyric-syllable:not(.sung){opacity:0}
.support-backing .support-word.sung{animation:voice-enter .26s cubic-bezier(.15,.82,.22,1) both}
.voice-rise{--voice-motion:translateY(.28em) scale(.93)}
.voice-swing{--voice-motion:translateX(-.2em) rotate(-8deg) scale(.92)}
.voice-pop{--voice-motion:translateY(.08em) scale(.74)}
.support-backing .hot{text-shadow:0 0 .16em color-mix(in srgb,var(--accent) 56%,transparent)}
@keyframes voice-enter{
  0%{opacity:.22;transform:var(--voice-motion)}
  68%{opacity:1;transform:scale(1.055)}
  100%{opacity:1;transform:none}
}
@media(prefers-reduced-motion:reduce){.support-backing .support-word.sung{animation:none}}
html.paused #support-vocals{opacity:.32}
</style>`);
replace('<div id="dbg"></div>', '<div id="lyricCredit" hidden></div><div id="dbg"></div>');
replace('  <div id="stage"></div>', '  <div id="stage"><div id="drift-world"></div></div>\n  <div id="support-vocals" class="vocal-layer"></div>');
replaceBlock('const CREDIT=', '  // chorus =', 'function prepLines(lines){\n  const out=lines.map(line=>({...line}));\n');
replaceBlock('  // long instrumental gaps', '// split the song', '  return out;\n}\n');
replaceBlock('/* penalise lyric files', 'function scoreCand');
replaceBlock('/* LRCLIB "lyricsfile"', 'const HID=', fs.readFileSync(path.join(__dirname,'wallpaper-lyrics.js'),'utf8').replace('__BRIDGE_TOKEN__',token)+'\n');
replace('const HID=', fs.readFileSync(path.join(__dirname,'support-vocals.js'),'utf8')+'\nconst HID=');
replace('const HID=', fs.readFileSync(path.join(__dirname,'drift-canvas.js'),'utf8')+'\nconst HID=');
replace('const HID=', 'const keyHash=key=>hashStr(String(key)).toString(36);\nconst HID=');
replaceBlock('async function fetchLyrics(){', '/* ---------- sync diagnostics', fs.readFileSync(path.join(__dirname,'fetch-lyrics.js'),'utf8')+'\n');

replaceBlock('// ad-libs: small lowercase', '/* ---------- mood:');
replace("S.camMode='auto';", "S.camMode='drift';");
replace('const R0=streamOn()&&S.idx>=0?S.scene:(S.region||S.scene);', 'const R0=reserveBackingArea(streamOn()&&S.idx>=0?S.scene:(S.region||S.scene));');
replace('function build(words,times,lineT,lineDur,custom){', 'function build(words,times,lineT,lineDur,custom,syllables,host=stage){');
replace('stage.appendChild(g);g.offsetWidth;', 'host.appendChild(g);g.offsetWidth;');
replace("      if(u.deco){if((u.mods||'').includes('mirror'))", "      if(u.deco){el.dataset.driftDecoration='';if((u.mods||'').includes('mirror'))");
replace("sp.className='ws';sp.textContent=words[id];el.appendChild(sp);", "sp.className='ws';const parts=fillTimedWord(sp,words[id],syllables?.[id]);el.appendChild(sp);");
replace('spans.push({el:sp,t:times[id],w:words[id],i:id,next:times[id+1]??null})', 'spans.push({el:sp,t:times[id],w:words[id],i:id,next:times[id+1]??null,syllables:parts})');
replaceBlock("      if(TH.letters&&!u.deco){", '      cam.appendChild(el);', `      if(TH.letters&&!u.deco){
        let li=0;
        for(const word of el.querySelectorAll('.ws')){
          const parts=word.querySelectorAll('.lyric-syllable');
          for(const part of parts.length?parts:[word]){
            const text=part.textContent;
            part.textContent='';
            for(const ch of text){
              const letter=document.createElement('span');letter.className='l';letter.textContent=ch;
              letter.style.setProperty('--i',li++%14);part.appendChild(letter);
            }
          }
        }
      }
`);
replace('  let words,times,t0;', '  let words,times,t0,syllables;');
replace('  S.carryFrom=S.cur&&!journey()&&!streamOn()?S.cur.U:null;retire(S.cur);S.cur=null;S.idx=i;', `  const previous=S.cur;
  const page=beginDriftPage(i,pos());
  const keep=page&&previous?.g.parentNode?.classList.contains('drift-ink');
  if(sharedLead(S.lines[i])){
    if(!keep)previous?.g.remove();
    if(ST.live.length)streamClear();
    if(CV.live.length)canvasClear();
    if(page&&!page.bounds)registerDriftArtwork(page);
    S.cur=null;S.idx=i;S.carryFrom=null;
    return;
  }
  const cleanHandoff=previous&&backingAt(pos());
  S.carryFrom=previous&&!page&&!cleanHandoff&&!journey()&&!streamOn()?previous.U:null;
  if(!keep){
    if(cleanHandoff)previous.g.remove();else retire(previous);
  }
  S.cur=null;S.idx=i;`);
replace('times=(L.wt&&L.wt.length===words.length)?L.wt:wordTimes(words,t0,next?next.t:t0+5);', '({times,syllables}=timingForLine(L,words,next));');
replace('S.cur=build(words,times,t0,i>=0&&S.lines[i+1]?S.lines[i+1].t-t0:0);', 'S.cur=build(words,times,t0,i>=0&&S.lines[i+1]?S.lines[i+1].t-t0:0,null,syllables,page?.ink);registerDriftArtwork(page,S.cur);');
replace('  if(i>=0&&S.lineCtx.adlib)addAdlib(S.cur,S.lineCtx.adlib,t0);\n', '');
replace("    const words=(L.text||'♪').split(/\\s+/).filter(Boolean);", "    const words=tokenize(L.text||'♪');");
replace('    const nx=src[k+1],times=(L.wt&&L.wt.length===words.length)?L.wt:wordTimes(words,L.t,nx?nx.t:L.t+5);', '    const {times,syllables}=timingForLine(L,words,src[k+1]);');
replace("sp.className='ws';sp.textContent=w;el.appendChild(sp);return{el:sp,t:times[j]}", "sp.className='ws';const parts=fillTimedWord(sp,w,syllables[j]);el.appendChild(sp);return{el:sp,t:times[j],syllables:parts}");
replace("sp.el.classList.toggle('on',on);if(on)hot=sp", "sp.el.classList.toggle('on',on);revealSyllables(sp,p);if(on)hot=sp");
replace('  const p=pos(),lead=.5;let i=-1;   // lines start their entrance early so the words LAND when they are sung\n  for(let k=0;k<S.lines.length;k++){if(S.lines[k].t<=p+((k===0||(S.lines[k-1]&&S.lines[k].t-S.lines[k-1].t>lead*2.5))?lead:0))i=k;else break}', '  const p=pos();let i=-1;\n  for(let k=0;k<S.lines.length;k++){if(S.lines[k].t<=p)i=k;else break}');
replace('const on=p>=s.t,vis=p+.12>=s.t;', 'const on=p>=s.t,vis=on;');
replace("s.el.classList.toggle('on',vis);if(on&&", "s.el.classList.toggle('on',vis);revealSyllables(s,p);if(on&&");
replace("  if(VIS.ribbon)ribTick(p);", "  tickDrift(p);\n  renderSupportVocals(p);\n  if(VIS.ribbon)ribTick(p);");
replace("place($('tickbox'),S.scene.x,S.scene.y,S.scene.w,S.scene.h)", "place($('tickbox'),S.scene.x,S.scene.y,S.scene.w,S.scene.h);place($('support-vocals'),S.scene.x,S.scene.y,S.scene.w,S.scene.h)");
replace('if(L&&L.text&&!ok){', 'if(L&&L.text&&!sharedLead(L)&&!ok){');
replace("if(!S.clockMode){S.clockMode=true;", "if(!S.clockMode){clearDrift();renderSupportVocals(NaN);S.clockMode=true;");
replace("  S.ribFor=null;S.idx=-99;setEcho();", "  clearDrift();S.ribFor=null;S.idx=-99;setEcho();");
replace('function softReset(why){', 'function softReset(why){\n  clearDrift();');
replace("if(on){S.hidden=true;S.reqId++;S.lines=[];", "if(on){S.hidden=true;renderLyricsCredit(null);S.reqId++;S.lines=[];");
replace("S.pendTrack={lines:S.lines,src:S.src,at:now};S.reqId++;S.lines=[];", "S.pendTrack={lines:S.lines,src:S.src,credit:S.lyricCredit,at:now};renderLyricsCredit(null);S.reqId++;S.lines=[];");
html=html.replaceAll('S.lines=P.lines;S.src=P.src;S.idx=-99;status(S.src)', 'S.lines=P.lines;S.src=P.src;renderLyricsCredit(P.credit);S.idx=-99;status(S.src)');
replace("  const changed=title!==S.title||artist!==S.artist;", "  const changed=title!==S.title||artist!==S.artist||!!(album&&S.album&&album!==S.album);");
replace("  if(!changed)return;", "  if(!changed)return;\n  clearDrift();S.mediaClock=null;S.basePos=0;S.baseT=performance.now();");
replace("const rawPos=()=>baseClock()+(S.kCur||0);", "const rawPos=()=>S.mediaClock?clockPosition(S.mediaClock,performance.now()):baseClock();");
replace("(SY.enabled?SY.auto:0)", "(SY.enabled&&!S.mediaClock?SY.auto:0)");
replace("if(i<S.idx&&S.idx>=0", "if(!S.mediaClock&&i<S.idx&&S.idx>=0");
replace("  if(S.title)LC.del(S.artist+'|'+S.title);\n", '');
replaceBlock('  try{if(p.provider&&', '  try{if(p.showinfo)');
replace('try{if(p.camera)S.camMode=p.camera.value;}catch(e){}', "try{if(p.camera&&S.camMode!==p.camera.value){S.camMode=p.camera.value;softReset('camera changed')}}catch(e){}");
replace("  if(idle){", "  const credit=$('lyricCredit');\n  credit.hidden=idle||!S.lyricCredit;\n  if(idle){");
replace("wallpaperRegisterMediaStatusListener(e=>{if(!e.enabled)", "wallpaperRegisterMediaStatusListener(e=>{S.mediaEnabled=e.enabled;if(!e.enabled)");
replace("wallpaperRegisterMediaPropertiesListener(e=>{try", "wallpaperRegisterMediaPropertiesListener(e=>{if(e?.title)S.nativeMediaAt=performance.now();try");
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
replace("  });\n  if(window.wallpaperRegisterAudioListener)", "  }\n  wallpaperRegisterMediaTimelineListener(e=>{if(e&&Number.isFinite(+e.position))S.nativeMediaAt=performance.now();if(!preciseMediaClock())applyTimeline(e)});\n  startWindowsMediaFallback(applyPlayback,applyTimeline);\n  if(window.wallpaperRegisterAudioListener)");
replaceBlock('// browser players (YouTube', 'function frame(now){');
replace('  try{stallCheck(now)}catch(e){}\n', '');
replaceBlock('  if(S.kLo!=null){', '  // idle -> clock');
replace('if(SY.enabled&&S.lines.length)calcSync()', 'if(SY.enabled&&!S.mediaClock&&S.lines.length)calcSync()');
replace('c.textContent=`clock ${pos().toFixed(2)}', "c.textContent=`clock ${preciseMediaClock()?'Windows':S.mediaClock?'native/holdover':'fallback'} ${pos().toFixed(2)}");
replace("  status('waiting for music…');", "  if(!S.title)status('waiting for music…');");
replace('title="show lyrics earlier"', 'title="Show this song’s lyrics earlier (saved per song)"');
replace('title="show lyrics later"', 'title="Show this song’s lyrics later (saved per song)"');
replace('data-d="0" title="reset"', 'data-d="0" title="Reset this song’s offset"');
fs.writeFileSync(path.join(projectDir,'index.html'),html);
if(!inProject)fs.copyFileSync(path.join(source,'preview.gif'),path.join(projectDir,'preview.gif'));
const project=JSON.parse(fs.readFileSync(path.join(source,'project.json'),'utf8'));
delete project.workshopid;
delete project.workshopurl;
delete project.general.properties.provider;
project.general.properties.camera.value='drift';
project.general.properties.camera.options.unshift({label:'Drift — continuous lyric canvas',value:'drift'});
project.title='Kinetic Lyrics — Line Sync';
project.description='Local edition with Spicy Lyrics syllable timing, and word-by-word animation for line-synced tracks. Based on Kinetic Lyrics by Il-Kikkinu (Workshop item 3837239839).';
project.visibility='private';
fs.writeFileSync(path.join(projectDir,'project.json'),JSON.stringify(project,null,2)+'\n');
fs.writeFileSync(path.join(out,'bridge.cjs'),fs.readFileSync(path.join(__dirname,'bridge.cjs'),'utf8').replace('__BRIDGE_TOKEN__',token));
if(!inProject)for(const name of ['Start.cmd','Start.ps1','media.ps1','README.txt'])fs.copyFileSync(path.join(__dirname,name),path.join(out,name));
