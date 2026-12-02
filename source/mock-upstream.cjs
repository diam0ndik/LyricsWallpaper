const assert = require('node:assert/strict');
const fixtures = {
  Line:{Type:'Line',source:'spotify',Content:[
    {Type:'Vocal',Text:'One whole line',StartTime:0.5,EndTime:1.6},
    {Type:'Vocal',Text:'Second line',StartTime:1.75,EndTime:3,OppositeAligned:true},
  ]},
  Syllable:{Type:'Syllable',source:'spicy_lyrics',UploadAttribution:{
    Uploader:{username:'Example contributor',url:'https://spicylyrics.org/uid/123'},
    Maker:{username:'Example maker',url:'https://spicylyrics.org/uid/124'},
  },Content:[{Type:'Vocal',Lead:{StartTime:2,EndTime:5.5,Syllables:[
    {Text:'Hel',StartTime:2.1,IsPartOfWord:true},{Text:'lo',StartTime:2.31,IsPartOfWord:false},{Text:'world',StartTime:3.05,EndTime:4,IsPartOfWord:false},
  ]},Background:[{StartTime:2.55,EndTime:5.5,Syllables:[{Text:'oh',StartTime:2.55},{Text:'yeah',StartTime:4.81}]}]},
  {Type:'Vocal',OppositeAligned:true,Lead:{StartTime:3.5,EndTime:4.5,Syllables:[{Text:'Another',StartTime:3.5}]}},
  ]},
  Static:{Type:'Static',source:'spotify',Content:[{Text:'No timing'}]},
};
global.fetch = async (target, options) => {
  const url = new URL(target);
  assert.equal(url.origin,'https://api.spicylyrics.org');
  assert.equal(options.headers.Authorization,'Bearer sl_sk_testing');
  const body = Body => new Response(JSON.stringify({Body}),{headers:{'Content-Type':'application/json'}});
  if (url.pathname === '/v1/tracks/search') {
    const title = url.searchParams.get('title');
    if (['Тест кириллицы','Тест кавера','Тест версии','Тест двух релизов'].includes(title)) {
      const base = {title,artists:['Poshlaya Molly'],album:'Test album',duration:123.4,tier:'other_artist',id:'Line'.padEnd(22,'0')};
      if (title==='Тест кавера') return body({results:[{...base,artists:['Another Artist']}]});
      if (title==='Тест версии') return body({results:[{...base,duration:116}]});
      if (title==='Тест двух релизов') return body({results:[base,{...base,id:'Other'.padEnd(22,'0')}]});
      return body({results:[base]});
    }
    assert.equal(url.searchParams.get('duration'),'123.4');
    assert.equal(url.searchParams.get('album'),'Test album');
    if (title==='Auth') return new Response(null,{status:401});
    if (title==='Limit') return new Response(null,{status:429,headers:{'retry-after':'60'}});
    return body({results:[{tier:title==='Likely'?'likely':'exact',id:title.padEnd(22,'0'),duration:123.4}]});
  }
  const type = url.pathname.split('/').at(-1).replace(/0+$/,'');
  return body(fixtures[type]);
};
