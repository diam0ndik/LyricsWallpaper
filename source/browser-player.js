let browserAudio=null;
let browserLyrics=null;

function setTrackArtwork(src){
  if((S.thumb||'')===src)return;
  S.thumb=src;
  if(src){
    $('art').src=src;
    softBg(src);accentFromImage(src);setEcho();
    return;
  }
  $('art').removeAttribute('src');
  $('eart').removeAttribute('src');
  $('bg').classList.remove('show');
  $('bg').style.backgroundImage='';
  S.artBg=null;S.pal=null;S.baseAccent=null;
  if(S.autoAccent)setAccent(S.manualAccent);
}

function ttmlTime(value,base,absolute){
  if(!value)return undefined;
  const offset=/^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(value);
  if(offset)return base+Number(offset[1])*({ms:.001,s:1,m:60,h:3600})[offset[2]];
  if(!/^\d+(?::\d+){0,2}(?:\.\d+)?$/.test(value))return undefined;
  const seconds=value.split(':').reduce((total,part)=>total*60+Number(part),0);
  return absolute||!value.includes(':')||value.split(':').length===2?seconds:base+seconds;
}

function parseLocalTTML(xml){
  if(/<!DOCTYPE/i.test(xml))throw new Error('TTML с DTD не поддерживается.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror')||doc.documentElement?.localName!=='tt')throw new Error('Не удалось прочитать TTML.');
  const absolute=xml.includes('music.apple.com/lyric-ttml-internal');
  const lines=[],background=[];
  const isBacking=node=>Array.from(node.attributes||[]).some(a=>a.localName==='role'&&a.value.split(/\s+/).includes('x-bg'));
  const bounds=(node,base)=>{
    const t=ttmlTime(node.getAttribute('begin'),base,absolute);
    const duration=ttmlTime(node.getAttribute('dur'),0,false);
    const end=ttmlTime(node.getAttribute('end'),base,absolute)??(duration===undefined?undefined:(t??base)+duration);
    return {t,end};
  };
  function collect(node,base,isBackground){
    const start=bounds(node,base);
    const cues=[];
    let text='',offset=0,lastEnd;
    function walk(el,parentTime){
      const current=bounds(el,parentTime);
      if(el!==node&&isBacking(el)){
        const voice=collect(el,parentTime,true);
        if(voice)background.push(voice);
        return;
      }
      if(el!==node&&Number.isFinite(current.t))cues.push([offset,current.t]);
      if(el!==node&&Number.isFinite(current.end))lastEnd=Math.max(lastEnd??0,current.end);
      for(const child of el.childNodes){
        if(child.nodeType===3||child.nodeType===4){
          text+=child.nodeValue;
          offset+=child.nodeValue.replace(/\s+/g,'').length;
        }else if(child.nodeType===1){
          if(child.localName==='br')text+=' ';
          else walk(child,current.t??parentTime);
        }
      }
    }
    walk(node,base);
    const t=start.t??cues[0]?.[1];
    if(!Number.isFinite(t)||!text.trim())return null;
    const end=isBackground?(start.end??lastEnd??t+3):(lastEnd??start.end);
    return {t,end,text:text.replace(/\s+/g,' ').trim(),cues};
  }
  function visit(node,base){
    if(node.localName==='p'){
      const voice=collect(node,base,false);
      if(voice)lines.push(voice);
      return;
    }
    const {t}=bounds(node,base);
    for(const child of node.children)visit(child,t??base);
  }
  visit(doc.documentElement,0);
  if(!lines.length)throw new Error('В TTML нет строк с таймингами.');
  return {lines:lines.sort((a,b)=>a.t-b.t),background};
}

function applyLocalLyrics(){
  S.lines=browserLyrics&&!S.hidden?prepareSpicyLines(browserLyrics.lines):[];
  prepareSpicyOverlaps(S.lines);
  S.spicyAdlibs=S.hidden?[]:browserLyrics?.background||[];
  S.lyDur=0;S.noneAt=0;S.idx=-99;
  S.src=S.hidden?'lyrics hidden':browserLyrics?'Локальный TTML':'Выбери TTML с текстом';
  renderLyricsCredit(null);
  status(S.src);
}

function initBrowserPlayer(applyPlayback){
  if(location.origin!==BRIDGE_URL)return;
  root.classList.add('browser-player');
  const panel=$('browser-panel'),audio=$('local-audio'),message=$('local-file-status');
  panel.hidden=false;
  $('browser-sync').append($('sync'),$('status'));
  const syncSetting=$('show-sync-controls');
  try{syncSetting.checked=localStorage.getItem('kinetic.showSyncControls')!=='false'}catch(e){}
  const updateSyncControls=()=>root.classList.toggle('hide-sync-controls',!syncSetting.checked);
  updateSyncControls();
  syncSetting.addEventListener('change',()=>{
    updateSyncControls();
    try{localStorage.setItem('kinetic.showSyncControls',String(syncSetting.checked))}catch(e){}
  });
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.open=false;panel.querySelector('summary').focus()}});
  let lyricsRequest=0;
  const syncAudio=()=>{
    if(browserAudio!==audio)return;
    if(Number.isFinite(audio.duration))S.dur=audio.duration;
    applyPlayback(!audio.paused&&!audio.ended);
  };
  for(const name of ['play','pause','ended','loadedmetadata','durationchange'])audio.addEventListener(name,syncAudio);
  audio.addEventListener('seeking',()=>{if(browserAudio===audio)softReset('local seek')});
  audio.addEventListener('error',()=>{if(browserAudio===audio){applyPlayback(false);message.textContent='Не удалось открыть аудио. Попробуй MP3 или Ogg.'}});
  $('local-track-input').addEventListener('change',e=>{
    const file=e.target.files[0];
    if(!file)return;
    const old=audio.getAttribute('src');
    audio.pause();
    browserAudio=audio;
    setTrackArtwork('');
    audio.src=URL.createObjectURL(file);
    if(old)URL.revokeObjectURL(old);
    audio.load();
    S.reqId++;S.mediaClock=null;S.pendTrack=null;S.dur=0;
    S.title='';S.artist='';
    softReset('local track');
    audio.hidden=false;
    message.textContent=file.name;
    setTrack(file.name.replace(/\.[^.]+$/,''),'','');
    syncAudio();
  });
  $('local-ttml-input').addEventListener('change',async e=>{
    const file=e.target.files[0];
    if(!file)return;
    const request=++lyricsRequest;
    try{
      if(file.size>5*1024*1024)throw new Error('TTML должен быть меньше 5 МБ.');
      const data=parseLocalTTML(await file.text());
      if(request!==lyricsRequest)return;
      browserLyrics=data;
      message.textContent=browserAudio?file.name:file.name+' · выбери аудио';
      if(browserAudio){softReset('local lyrics');applyLocalLyrics()}
    }catch(error){if(request===lyricsRequest)message.textContent=error.message}
  });
  $('system-track').addEventListener('click',()=>{
    if(!browserAudio)return;
    const old=audio.getAttribute('src');
    audio.pause();
    browserAudio=null;
    audio.removeAttribute('src');audio.load();audio.hidden=true;
    if(old)URL.revokeObjectURL(old);
    $('local-track-input').value='';
    S.reqId++;S.title='';S.artist='';S.dur=0;S.mediaClock=null;S.lastTL=null;
    S.lines=[];S.spicyAdlibs=[];S.noneAt=0;
    $('t').textContent='';$('a').textContent='';$('ticker').textContent='';
    renderLyricsCredit(null);softReset('system track');
    message.textContent='Источник: Windows';
    status('waiting for music…');
  });
}
