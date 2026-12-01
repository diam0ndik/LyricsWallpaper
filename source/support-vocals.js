function vocalLanes(groups,onlyOverlaps){
  const result=[];
  let component=[],ends=[],until=0;
  function flush(){
    if(!onlyOverlaps||ends.length>1)for(const group of component){
      group.lanes=ends.length;
      group.pageKey=component[0].line;
      group.pageEnd=until;
      group.last=group.end===until;
      result.push(group);
    }
    component=[];ends=[];until=0;
  }
  for(const group of groups.sort((a,b)=>a.start-b.start)){
    if(group.start>=until)flush();
    const available=ends.findIndex(end=>end<=group.start);
    const lane=available<0?ends.length:available;
    ends[lane]=group.end;
    group.lane=lane;
    component.push(group);
    until=Math.max(until,group.end);
  }
  flush();
  return result;
}

function prepareSupportVocals(lines,background){
  const lead=vocalLanes(lines.flatMap((line,i)=>{
    const next=lines[i+1];
    const end=line.end??next?.t??line.t+4;
    return line.text&&end>line.t?[{start:line.t,end,line,next,backing:false}]:[];
  }),true);
  const backing=vocalLanes(background.map(line=>({start:line.t,end:line.end,line,backing:true})),false);
  return {
    lines,
    groups:[...lead,...backing],
    shared:new Set(lead.map(group=>group.line)),
    pages:new Map(lead.map(group=>[group.line,group.pageKey])),
    leadGroups:new Map(lead.map(group=>[group.line,group])),
    reserve:new Set(lines.filter((line,i)=>line.text&&backing.some(group=>
      group.start<(lines[i+1]?.t??line.end??line.t+4)&&group.end>line.t))),
  };
}

function vocalPlan(){
  return !S.ghost&&S.supportVocals?.lines===S.lines?S.supportVocals:null;
}

function sharedLead(line){
  return !!vocalPlan()?.shared.has(line);
}

function reserveBackingArea(rect){
  if(!vocalPlan()?.reserve.has(S.lines[S.idx]))return rect;
  const bottom=S.scene.y+S.scene.h*.75;
  const h=bottom-rect.y;
  return h>=rect.h*.48?{...rect,h:Math.min(rect.h,h)}:{...S.scene,h:S.scene.h*.75};
}

function activeSupportVocals(groups,p){
  return groups.filter(group=>p>=group.start&&p<group.end);
}

function backingAt(p){
  return vocalPlan()?.groups.some(group=>group.backing&&group.start<=p&&p<group.end);
}

function supportVocalNode(group){
  const el=document.createElement('div');
  el.className='support-vocal '+(group.backing?'support-backing':'support-lead');
  const text=document.createElement('div');
  text.className='support-text';
  text.dir='auto';
  el.append(text);
  const start=group.backing ? .765 : .105;
  const height=(group.backing ? .15 : .64)/group.lanes;
  el.style.setProperty('--voice-top',(start+height*group.lane)*100+'%');
  el.style.setProperty('--voice-height',height*100+'%');
  el.style.setProperty('--voice-size',String(Math.min(group.backing ? .067 : .112,height*.45)));
  const words=tokenize(group.line.text);
  const {times,syllables}=timingForLine(group.line,words,group.next);
  const seed=hashStr(group.line.text)>>>0;
  const fonts=['f-cond','f-black','f-impact','f-serif'];
  const spans=words.map((word,i)=>{
    if(i&&!CJK.test(words[i-1]))text.append(' ');
    const span=document.createElement('span');
    const style=(seed+i)%6;
    span.className='support-word '+fonts[(seed+i*3)%fonts.length]+(style===0?' outline':style<=2?' acc':'');
    if(group.backing)span.classList.add(['voice-rise','voice-swing','voice-pop'][(seed+i)%3]);
    const parts=fillTimedWord(span,word,syllables[i]);
    text.append(span);
    return {el:span,t:times[i],syllables:parts};
  });
  return {el,text,spans,size:null};
}

function renderSupportVocals(p){
  const layer=$('support-vocals');
  const plan=vocalPlan();
  const active=VIS.main&&plan?activeSupportVocals(plan.groups,p):[];
  const nodes=S.supportNodes??=new Map();
  for(const [group,node] of nodes){
    const parked=!group.backing&&group.last&&node.host!==layer&&node.host.isConnected&&p>=group.end;
    if(node.host.isConnected&&(active.includes(group)||parked))continue;
    node.el.remove();
    nodes.delete(group);
  }
  for(const group of active){
    let node=nodes.get(group);
    if(!node){
      node=supportVocalNode(group);
      nodes.set(group,node);
      node.host=!group.backing&&drift.current?.key===group.pageKey?drift.current.voices:layer;
      node.host.append(node.el);
    }
    if(node.size!==S.layoutSig){
      node.size=S.layoutSig;
      const factor=Math.min(1,(node.el.clientHeight*.92)/Math.max(node.text.scrollHeight,1));
      node.text.style.setProperty('--voice-fit',String(factor));
    }
    let hot=null;
    for(const word of node.spans){
      const sung=p>=word.t;
      word.el.classList.toggle('sung',sung);
      revealSyllables(word,p);
      if(group.backing&&sung&&(!hot||word.t>=hot.t))hot=word;
    }
    if(node.hot!==hot){
      node.hot?.el.classList.remove('hot');
      hot?.el.classList.add('hot');
      node.hot=hot;
    }
  }
}
