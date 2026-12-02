function prepareSpicyOverlaps(lines){
  const slots=new Map();
  let group=[],laneEnds=[],groupEnd=-Infinity;
  const flush=()=>{
    if(laneEnds.length>1){
      const variant=hashStr(group[0].line.text)%3;
      const fontPair=[['f-cond','f-serif'],['f-black','f-mono'],['f-impact','f-serif']][variant];
      for(const slot of group){
        slot.count=laneEnds.length;
        slot.fontPair=fontPair;
        slots.set(slot.line,slot);
      }
    }
    group=[];laneEnds=[];groupEnd=-Infinity;
  };
  lines.forEach((line,i)=>{
    if(!line.text)return;
    const end=line.end??lines[i+1]?.t??line.t+4;
    if(end<=line.t)return;
    if(line.t>=groupEnd)flush();
    const free=laneEnds.findIndex(time=>time<=line.t);
    const lane=free<0?laneEnds.length:free;
    laneEnds[lane]=end;
    group.push({line,i,lane,end});
    groupEnd=Math.max(groupEnd,end);
  });
  flush();
  S.spicyOverlapPlan={lines,slots};
}

function spicyOverlapSlots(){
  const plan=S.spicyOverlapPlan;
  return plan?.lines===S.lines?plan.slots:null;
}

function createOverlapVoice(slot){
  const screen=S.scene,line=slot.line;
  const laneHeight=screen.h*.76/slot.count;
  const rect={
    x:screen.x+screen.w*.04,y:screen.y+screen.h*.09+slot.lane*laneHeight,
    w:screen.w*.92,h:laneHeight*.94,
  };
  const words=tokenize(line.text);
  const times=line.wt?.length===words.length?line.wt:wordTimes(words,line.t,slot.end);
  const previous={idx:S.idx,lineCtx:S.lineCtx,carryFrom:S.carryFrom,lastComp:S.lastComp,
    prevLay:S.prevLay,lastTheme:S.lastTheme,followZ:S.followZ};
  Object.assign(S,{
    idx:slot.i,carryFrom:null,
    lineCtx:{k:slot.i,chorus:!!line.chorus,rep:line.rep||0,text:line.text,adlibOnly:!!line.adlibOnly},
  });
  try{
    const voice=build(words,times,line.t,slot.end-line.t,null,rect,slot.fontPair,line.sy);
    voice.noCanvas=true;
    voice.layout=S.layoutSig;
    if(line.adlib)addAdlib(voice,line.adlib,line.t);
    return voice;
  }finally{Object.assign(S,previous)}
}

const OVERLAP_EXIT_SECONDS=.34;

function updateSpicyOverlaps(p){
  const slots=VIS.main&&!S.hidden&&Number.isFinite(p)?spicyOverlapSlots():null;
  const voices=S.spicyOverlapVoices??=new Map();
  for(const [line,voice] of voices){
    const slot=slots?.get(line);
    if(slot&&p>=line.t&&p<slot.end+OVERLAP_EXIT_SECONDS&&voice.layout===S.layoutSig&&voice.g.isConnected){
      const style=voice.g.style;
      if(p>=slot.end){
        if(!style.opacity){
          drawSpicyVoice(voice,slot.end,false,false);
          voice.hot?.classList.remove('hot');
          voice.hot=null;
        }
        const opacity=(1-(p-slot.end)/OVERLAP_EXIT_SECONDS)**2;
        style.opacity=String(opacity);
        style.setProperty('--overlap-exit-transform',`translateY(${-12*(1-opacity)}px)`);
      }else if(style.opacity){
        style.opacity='';
        style.removeProperty('--overlap-exit-transform');
      }
      continue;
    }
    voice.g.remove();
    voices.delete(line);
  }
  if(!slots)return null;
  const active=[];
  let latest=null,hasMain=false,hasOpposite=false;
  for(const [line,slot] of slots){
    if(p<line.t)break;
    if(p>=slot.end)continue;
    let voice=voices.get(line);
    if(!voice){
      voice=createOverlapVoice(slot);
      voices.set(line,voice);
    }
    drawSpicyVoice(voice,p,false,false);
    active.push({line,voice});
    if(line.oppositeAligned)hasOpposite=true;
    else hasMain=true;
    latest=voice;
  }
  const duet=hasMain&&hasOpposite;
  for(const {line,voice} of active){
    voice.g.classList.toggle('overlap-main',duet&&!line.oppositeAligned);
    voice.g.classList.toggle('overlap-secondary',duet&&line.oppositeAligned);
  }
  return latest;
}
