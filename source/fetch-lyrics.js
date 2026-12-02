async function fetchLyrics(){
  const id=++S.reqId,key=S.artist+'|'+S.title;
  S.lines=[];S.spicyAdlibs=[];S.idx=-99;S.src='';S.lyDur=0;S.noneAt=0;S.provLog='';
  renderLyricsCredit(null);resetSync(key);
  S.hidden=HID.has(key);updHide();
  if(S.hidden){status('lyrics hidden');return}
  if(!S.artist){status('track artist unavailable');return}
  status('finding lyrics…');
  await new Promise(resolve=>setTimeout(resolve,800));
  if(id!==S.reqId)return;

  const meta={title:S.title,artist:S.artist,album:S.album,duration:S.dur||''};
  const cacheKey=JSON.stringify(meta);
  try{
    const cached=S.cache.get(cacheKey);
    const hit=cached&&Date.now()-cached.at<86400000;
    const data=hit?cached.data:await requestLyrics(meta);
    if(id!==S.reqId)return;
    DG.begin(key,[],S.dur);
    if(!data.lines.length&&!data.background?.length){
      S.provLog=data.reason;
      DG.chose(null,null);
      status(data.reason==='no_match'?'no exact track match':'no timed lyrics');
      return;
    }
    if(!hit){
      if(S.cache.size>=40)S.cache.delete(S.cache.keys().next().value);
      S.cache.set(cacheKey,{at:Date.now(),data});
    }
    S.lines=prepareSpicyLines(data.lines);
    prepareSpicyOverlaps(S.lines);
    S.spicyAdlibs=data.background||[];
    const precision=S.lines.some(line=>line.sy?.some(Boolean))||S.spicyAdlibs.some(note=>spicyWordTiming(note).sy)
      ?'syllable sync':S.lines.some(line=>line.wt?.length)?'word sync':'line sync';
    S.src=(CREDIT_LABELS[data.credit.source]||'unknown source')+' · '+precision;
    S.lyDur=data.duration||0;
    S.idx=-99;
    renderLyricsCredit(data.credit);
    status(S.src);
    DG.chose({src:S.src,dur:S.lyDur},S.lines);
  }catch(error){
    if(id!==S.reqId)return;
    const message={
      api_auth:'check Spicy Lyrics API key',
      api_limit:'Spicy Lyrics rate limit · retrying',
      api_unavailable:'Spicy Lyrics unavailable · retrying',
      bridge_access:'use the matching local helper',
    }[error.message]||'start the local lyrics helper · retrying';
    S.provLog=error.message;
    if(error.message!=='api_auth'&&error.message!=='bridge_access')S.noneAt=performance.now();
    status(message);
  }
}

