const drift={current:null,incoming:null,move:null,previous:null,index:-1,direction:null};
const DRIFT_DIRECTIONS=[[.59,0],[.48,.36],[0,.49],[-.48,.36],[-.59,0],[-.48,-.36],[0,-.49],[.48,-.36]];

function driftOn(){
  return S.camMode==='drift'&&camOn();
}

function driftPageKey(i){
  const line=S.lines[i];
  return line?.text?(vocalPlan()?.pages.get(line)??line):null;
}

function clearDrift(){
  if(!drift.current&&!drift.incoming)return;
  const world=$('drift-world');
  world.replaceChildren();
  world.style.transform='';
  Object.assign(drift,{current:null,incoming:null,move:null,previous:null,index:-1,direction:null});
}

function driftHeading(){
  return (hashStr(S.title+'|heading')>>>8)%DRIFT_DIRECTIONS.length;
}

function driftDirection(text,index,last){
  const axis=driftHeading(),forward=DRIFT_DIRECTIONS[axis];
  const offsets=[0,1,-1,2,-2];
  const first=(hashStr(S.title+'|'+text+'|'+index)>>>8)%offsets.length;
  for(let i=0;i<offsets.length;i++){
    const bend=offsets[(first+i)%offsets.length];
    const candidate=DRIFT_DIRECTIONS[(axis+bend+DRIFT_DIRECTIONS.length)%DRIFT_DIRECTIONS.length];
    const x=candidate[0]*.68+forward[0]*.32,y=candidate[1]*.68+forward[1]*.32;
    if(!last||((x!==last[0]||y!==last[1])&&x*last[0]+y*last[1]>0))return [x,y];
  }
  return forward;
}

function driftPageView(page,p){
  if(!page.glide)return page.point;
  const {start,end,x,y}=page.glide;
  const progress=smoothDrift((p-start)/(end-start))-.5;
  return {x:page.point.x+progress*x,y:page.point.y+progress*y};
}

function makeDriftPage(key,point,index,direction=DRIFT_DIRECTIONS[driftHeading()]){
  const el=document.createElement('div'),ink=document.createElement('div'),voices=document.createElement('div');
  const box=S.scene;
  el.className='drift-page';
  ink.className='drift-ink';
  voices.className='vocal-layer';
  place(voices,box.x,box.y,box.w,box.h);
  ink.style.transformOrigin=`${box.x+box.w/2}px ${box.y+box.h/2}px`;
  el.style.transform=`translate3d(${point.x}px,${point.y}px,0)`;
  ink.append(voices);
  el.append(ink);
  $('drift-world').append(el);
  const group=vocalPlan()?.leadGroups.get(S.lines[index]);
  // Lane reuse must not change the path. Glide once through the whole overlap.
  const start=group?.pageKey.t,end=group?.pageEnd,span=end-start;
  const amount=Math.min(.12,span*.033)/Math.hypot(...direction);
  const glide=span>0?{start,end,x:direction[0]*box.w*amount,y:direction[1]*box.h*amount}:null;
  return {el,ink,voices,key,point,glide};
}

function beginDriftPage(i,p){
  const key=driftOn()?driftPageKey(i):null;
  const previous=drift.current;
  if(!key){clearDrift();return null}
  if(previous?.key===key&&i>=drift.index){
    drift.index=i;
    return previous;
  }
  if(!previous||drift.index!==i-1){
    clearDrift();
    drift.current=makeDriftPage(key,{x:0,y:0},i);
  }else{
    if(drift.incoming?.key!==key)planDriftMove(i,p);
    drift.previous?.el.remove();
    drift.previous=previous;
    previous.fadeStart=drift.move.end;
    previous.fadeEnd=Math.min(previous.fadeStart+.53,S.lines[i+1]?.t??Infinity);
    drift.current=drift.incoming;
    drift.incoming=null;
  }
  drift.index=i;
  return drift.current;
}

function driftLeadTime(index){
  return Math.min(.44,Math.max(0,S.lines[index].t-S.lines[index-1].t)*.46);
}

function planDriftMove(index,p){
  const line=S.lines[index],next=S.lines[index+1];
  const lead=driftLeadTime(index);
  const tail=Math.min(.20,lead*.43,next?Math.max(0,next.t-line.t)*.34:.20);
  const leaving=drift.current;
  leaving.ink.classList.add('drift-receding');
  const from=drift.move&&p<drift.move.end?driftViewAt(drift.move,p):null;
  const direction=driftDirection(line.text,index,drift.direction);
  drift.direction=direction;
  const point={x:leaving.point.x+direction[0]*S.scene.w,y:leaving.point.y+direction[1]*S.scene.h};
  drift.incoming=makeDriftPage(driftPageKey(index),point,index,direction);
  drift.move={from,entering:drift.incoming,start:Math.min(p,line.t-lead),onset:line.t,end:line.t+tail,leaving};
}

function smoothDrift(value){
  const t=Math.max(0,Math.min(1,value));
  return t*t*t*(10+t*(-15+6*t));
}

function driftProgress(move,p){
  return smoothDrift((p-move.start)/Math.max(.001,move.end-move.start));
}

function driftViewAt(move,p){
  const ease=driftProgress(move,p);
  const from=move.from??driftPageView(move.leaving,p),to=driftPageView(move.entering,p);
  return {x:from.x+(to.x-from.x)*ease,y:from.y+(to.y-from.y)*ease};
}

function driftLook(page,move,p){
  // Reach the original Follow opacity by the time the new line starts.
  const progress=move?driftProgress(move,p):1;
  const incoming=move?Math.max(0,Math.min(1,(p-move.start)/Math.max(.001,move.onset-move.start))):1;
  const fade=page.fadeEnd===undefined||p<page.fadeStart?1:
    Math.max(0,1-(p-page.fadeStart)/Math.max(.001,page.fadeEnd-page.fadeStart));
  page.ink.style.scale=String(1-.38*progress);
  page.ink.style.opacity=String((1-.78*incoming)*fade);
}

function registerDriftArtwork(page,composition){
  if(!page)return;
  const screen=S.scene;
  let bounds={x0:screen.x+screen.w*.13,x1:screen.x+screen.w*.87,y0:screen.y+screen.h*.14,y1:screen.y+screen.h*.73};
  if(composition){
    const rects=composition.P.flatMap(({cam,scr})=>composition.U.flatMap(unit=>{
      if(unit.deco||!unit.geo||unit.el.parentNode!==cam)return [];
      const {x,y,r}=unit.geo,angle=r*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
      const w=unit.el.offsetWidth/2,h=unit.el.offsetHeight/2;
      const hw=w*cos+h*sin,hh=w*sin+h*cos;
      return [{x0:scr.x+x-hw,x1:scr.x+x+hw,y0:scr.y+y-hh,y1:scr.y+y+hh}];
    }));
    if(rects.length)bounds={
      x0:Math.min(...rects.map(rect=>rect.x0)),
      x1:Math.max(...rects.map(rect=>rect.x1)),
      y0:Math.min(...rects.map(rect=>rect.y0)),
      y1:Math.max(...rects.map(rect=>rect.y1)),
    };
  }
  page.bounds=bounds;
  const last=drift.previous;
  if(!last?.bounds)return;
  const shift=driftClearance(last,page,screen);
  last.cluttered=!shift;
  if(shift)last.ink.style.translate=`${shift.x}px ${shift.y}px`;
}

function driftClearance(old,current,screen){
  const rx=screen.x+screen.w/2,ry=screen.y+screen.h/2;
  const dx=old.point.x-current.point.x,dy=old.point.y-current.point.y;
  const a=old.bounds,b=current.bounds,pad=Math.min(screen.w,screen.h)*.025;
  const x0=rx+(a.x0-rx)*.62+dx,x1=rx+(a.x1-rx)*.62+dx;
  const y0=ry+(a.y0-ry)*.62+dy,y1=ry+(a.y1-ry)*.62+dy;
  if(x1+pad<=b.x0||x0-pad>=b.x1||y1+pad<=b.y0||y0-pad>=b.y1)return {x:0,y:0};
  const x=dx<0?b.x0-x1-pad:b.x1-x0+pad;
  const y=dy<0?b.y0-y1-pad:b.y1-y0+pad;
  const visibleX=Math.min(x1+x,screen.x+screen.w)-Math.max(x0+x,screen.x);
  const visibleY=Math.min(y1+y,screen.y+screen.h)-Math.max(y0+y,screen.y);
  if(visibleX>screen.w*.055&&(visibleY<screen.h*.055||Math.abs(x)/screen.w<Math.abs(y)/screen.h))return {x,y:0};
  if(visibleY>screen.h*.055)return {x:0,y};
  return null;
}

function tickDrift(p){
  if(!drift.current)return;
  const movingBetween=drift.move?.leaving&&p<drift.move.end;
  if(!movingBetween&&!drift.incoming){
    let next=drift.index+1;
    while(driftPageKey(next)===drift.current.key)next++;
    const line=S.lines[next];
    if(line?.text&&p>=line.t-driftLeadTime(next))planDriftMove(next,p);
  }
  const move=drift.move;
  const view=move?driftViewAt(move,p):driftPageView(drift.current,p);
  $('drift-world').style.transform=`translate3d(${-view.x}px,${-view.y}px,0)`;
  const previous=drift.previous;
  if(previous){
    if(previous.cluttered||p>=previous.fadeEnd){
      previous.el.remove();
      drift.previous=null;
    }else driftLook(previous,move?.leaving===previous?move:null,p);
  }
  if(move?.leaving===drift.current)driftLook(drift.current,move,p);
  if(move&&p>=move.end)drift.move=null;
}
