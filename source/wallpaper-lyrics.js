const BRIDGE_URL='http://127.0.0.1:38473';
const BRIDGE_TOKEN='__BRIDGE_TOKEN__';
const CREDIT_LABELS={spicy_lyrics:'Spicy Lyrics',apple_music:'Apple Music',spotify:'Spotify'};

function spicyWordTiming(line,next){
  const cues=(line.cues||[]).filter(([offset,time])=>Number.isInteger(offset)&&offset>=0&&Number.isFinite(time));
  if(!cues.length)return {wt:null,sy:null};
  const words=tokenize(line.text);
  const end=Math.min(line.end??Infinity,next?.t??line.t+5);
  const estimated=wordTimes(words,line.t,end);
  const wt=[],sy=[];
  let offset=0,cue=0,time;
  for(const [i,word] of words.entries()){
    while(cue<cues.length&&cues[cue][0]<=offset)time=cues[cue++][1];
    wt.push(time??estimated[i]);
    const parts=[{offset:0,t:wt[i]}];
    while(cue<cues.length&&cues[cue][0]<offset+word.length){
      const [start,t]=cues[cue++];
      const last=parts[parts.length-1];
      if(start>offset+last.offset&&t>last.t)parts.push({offset:start-offset,t});
      time=t;
    }
    sy.push(parts.length>1?parts.map((part,j)=>({t:part.t,text:word.slice(part.offset,parts[j+1]?.offset)})):null);
    offset+=word.length;
  }
  return {wt,sy:sy.some(Boolean)?sy:null};
}

function renderSpicyWord(el,word,t,parts){
  if(!parts){el.textContent=word;return {el,t};}
  el.classList.add('has-syllables');
  const syllables=parts.map(part=>{
    const span=document.createElement('span');
    span.className='syllable';span.textContent=part.text;
    el.append(span);
    return {el:span,t:part.t};
  });
  return {el,t:parts[0].t,syllables};
}

function tickSpicyWord(word,p,lead=0){
  const on=p>=word.t;
  word.el.classList.toggle('on',p+(word.syllables?0:lead)>=word.t);
  if(!word.syllables)return on?word.el:null;
  let hot=null;
  for(const part of word.syllables){
    const visible=p>=part.t;
    part.el.classList.toggle('on',visible);
    if(visible)hot=part.el;
  }
  return hot;
}

function mainSpicyTiming(line,text){
  if(!line.wt&&!line.sy)return {wt:null,sy:null};
  const offsets=new Map();
  let offset=0;
  tokenize(line.text).forEach((word,index)=>{offsets.set(offset,{word,index});offset+=word.length});
  const selected=[];
  offset=0;
  for(const section of line.text.split(/(\([^)]*\))/)){
    if(section.startsWith('(')&&section.endsWith(')'))offset+=section.replace(/\s/g,'').length;
    else for(const word of tokenize(section)){
      const source=offsets.get(offset);
      if(source?.word!==word)return {wt:null,sy:null};
      selected.push(source.index);
      offset+=word.length;
    }
  }
  if(selected.length!==tokenize(text).length)return {wt:null,sy:null};
  return {wt:line.wt?selected.map(i=>line.wt[i]):null,sy:line.sy?selected.map(i=>line.sy[i]):null};
}

function prepareSpicyLines(input){
  // Use the original wallpaper's break, chorus and line-splitting rules.
  const lines=input.filter(line=>line.text&&!CREDIT.test(line.text));
  return prepLines(lines.map((line,i)=>({
    t:line.t,end:line.end,text:line.text,oppositeAligned:line.oppositeAligned===true,...spicyWordTiming(line,lines[i+1]),
  }))).sort((a,b)=>a.t-b.t);
}

function updateSpicyAdlibs(p,line){
  const active=VIS.main&&!S.hidden?(S.spicyAdlibs||[]).filter(note=>note.t<=p&&p<note.end):[];
  let layer=S.spicyAdlib;
  if(layer&&(!active.length||layer.layout!==S.layoutSig||!layer.el.isConnected)){
    layer.el.remove();
    layer=S.spicyAdlib=null;
  }
  if(!active.length)return;
  if(!layer){
    if(!line)return;
    const el=addAdlib(line,active.map(note=>note.text).join(' · '),p,stage);
    if(!el)return;
    el.classList.add('spicy-adlib');
    el.replaceChildren();
    el.style.transition='opacity .18s ease-out';
    layer=S.spicyAdlib={el,layout:S.layoutSig,notes:new Map()};
  }
  for(const [note,row] of layer.notes){
    if(active.includes(note))continue;
    row.el.remove();
    layer.notes.delete(note);
  }
  for(const note of active){
    let row=layer.notes.get(note);
    if(!row){
      const el=document.createElement('div'),words=tokenize(note.text);
      const {wt,sy}=spicyWordTiming(note),times=wt??wordTimes(words,note.t,note.end);
      const spans=words.map((word,i)=>{
        const span=document.createElement('span');
        span.className='spicy-adlib-word';
        if(i&&!CJK.test(words[i-1]))el.append(' ');
        el.append(span);
        return renderSpicyWord(span,word,times[i],sy?.[i]);
      });
      layer.el.append(el);
      row={el,spans,hot:null};
      layer.notes.set(note,row);
    }
    let hot=null;
    for(const word of row.spans){
      hot=tickSpicyWord(word,p)||hot;
    }
    if(row.hot!==hot){
      row.hot?.classList.remove('hot');
      hot?.classList.add('hot');
      row.hot=hot;
    }
  }
}

function renderLyricsCredit(credit){
  S.lyricCredit=credit;
  const box=$('lyricCredit');
  box.replaceChildren();
  box.hidden=!credit;
  if(!credit)return;
  box.append('Lyrics: '+(CREDIT_LABELS[credit.source]||'unknown source'));
  if(credit.source!=='spicy_lyrics')return;
  for(const [role,person] of [['Uploaded by',credit.uploader],['Sync by',credit.maker]]){
    if(!person?.username)continue;
    box.append(' · '+role+' ');
    if(/^https:\/\/spicylyrics\.org\/uid\/[A-Za-z0-9_-]+\/?$/.test(person.url)){
      const link=document.createElement('a');
      link.href=person.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.textContent=person.username;
      box.append(link);
    }else box.append(person.username);
  }
}

async function bridgeRequest(path,timeout){
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),timeout);
  try{
    const response=await fetch(BRIDGE_URL+path,{headers:{'X-Kinetic-Lyrics':BRIDGE_TOKEN},signal:abort.signal,cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'bridge_error');
    return data;
  }finally{clearTimeout(timer)}
}
const requestLyrics=meta=>bridgeRequest('/now-playing?'+qs(meta),27000);

function timestampedPosition(media,now){
  if(!Number.isFinite(media.position)||media.position<0||!Number.isFinite(media.updatedAt)||media.updatedAt<=0)return null;
  const age=(now-media.updatedAt)/1000;
  if(age<-.35||age>86400)return null;
  const rate=media.playing?(media.rate>0&&media.rate<=4?media.rate:1):0;
  const position=media.position+Math.max(0,age)*rate;
  if(media.duration>0&&position>media.duration+1)return null;
  return {position,rate};
}

function clockPosition(clock,now){
  const elapsed=Math.max(0,now-clock.at)/1000;
  const correction=clock.correction||0;
  const slide=Math.sign(correction)*Math.min(Math.abs(correction),elapsed*.24);
  return clock.position+elapsed*clock.rate+slide;
}

function alignMediaClock(clock,position,rate,now,seek=false){
  if(!clock)return {position,rate,at:now,correction:0};
  const current=clockPosition(clock,now),error=position-current;
  if(seek||clock.rate!==rate||Math.abs(error)>=.85||rate===0){
    return {...clock,position,rate,at:now,correction:0};
  }
  if(Math.abs(error)<.035)return clock;
  return {...clock,position:current,rate,at:now,correction:error};
}

function readNativeClock(clock,position,now,playing,seek){
  const whole=Math.abs(position-Math.round(position))<.02;
  const current=clock?clockPosition(clock,now):position;
  const earliest=position-(whole ? .10 : .08),latest=position+(whole ? 1.12 : .22);
  const target=seek?position+(whole&&playing ? .35 : 0):Math.max(earliest,Math.min(latest,current));
  return alignMediaClock(clock,target,playing?(clock?.resumeRate||1):0,now,seek);
}

function readWindowsClock(clock,media,wall,now){
  if(clock?.fromWindows&&media.updatedAt<clock.reportAt)return null;
  // Some sessions resend an unchanged raw position with a fresh report time.
  const repeated=clock?.fromWindows&&media.playing&&clock.reportPlaying&&media.position===clock.reportPos;
  const reportAt=repeated?clock.reportAt:media.updatedAt;
  const time=timestampedPosition({...media,updatedAt:reportAt},wall);
  if(!time)return null;
  const next=alignMediaClock(clock,time.position,time.rate,now);
  return {...next,fromWindows:true,readAt:now,reportAt,reportPos:media.position,
    reportPlaying:!!media.playing,resumeRate:time.rate||clock?.resumeRate||1};
}

function setClockPlaying(playing){
  const clock=S.mediaClock;
  if(!clock||(clock.rate>0)===playing)return;
  const now=performance.now();
  S.mediaClock={...clock,position:clockPosition(clock,now),at:now,rate:playing?(clock.resumeRate||1):0,correction:0};
}

function preciseMediaClock(now=performance.now()){
  const clock=S.mediaClock;
  return clock?.fromWindows&&now-clock.readAt<3600?clock:null;
}

function startWindowsMediaFallback(applyPlayback,applyTimeline){
  let pending=false,usingFallback=false;
  const needsFallback=()=>S.mediaEnabled!==false&&performance.now()-(S.nativeMediaAt??-8000)>7000;
  async function poll(){
    if(pending||browserAudio||S.mediaEnabled===false)return;
    pending=true;
    try{
      const media=await bridgeRequest('/media',1600);
      if(browserAudio||S.mediaEnabled===false)return;
      const fallback=needsFallback();
      if(media?.title){
        const [title,artist]=fixMeta(media.title,media.artist);
        const sameArtist=artist===S.artist||!!artist&&!!S.artist&&sim(mainArtist(artist),mainArtist(S.artist))===1;
        const changed=title!==S.title||!sameArtist;
        if(changed&&!fallback)return;
        if(fallback){
          usingFallback=true;
          if(changed)S.lastTL=null;
          setTrack(media.title,media.artist,media.albumTitle);
        }
        const now=performance.now();
        const wall=Date.now(),native=S.nativePlayback;
        if(!fallback&&native&&wall-native.at<1400&&media.playing!==native.playing&&media.updatedAt<native.at)return;
        const clock=readWindowsClock(S.mediaClock,media,wall,now);
        if(!clock){
          if(fallback){applyPlayback(!!media.playing);applyTimeline(media)}
          return;
        }
        applyPlayback(!!media.playing);
        S.mediaClock=clock;
        if(media.duration>0)S.dur=media.duration;
        S.tlRaw=media.position;
      }else if(fallback&&usingFallback){
        applyPlayback(false);
        usingFallback=false;
      }
    }catch(error){
      if(!S.title)status('waiting for music · check local helper');
    }finally{pending=false}
  }
  setInterval(poll,900);
  setTimeout(poll,500);
}
