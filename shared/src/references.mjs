// Identifiers are candidates until an exact DOI comes back from the registry.
const identifier=/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i;
export function doiOf(value){
  if(typeof value!=="string"||value.length>220)return null;
  const doi=value.trim().replace(/^(?:doi:\s*|https:\/\/(?:dx\.)?doi\.org\/)/i,"");
  return doi.length<=180 && identifier.test(doi)&&!doi.split("/").some(s=>!s||s==="."||s==="..")?doi.toLowerCase():null;
}
export function lookupInput(mode,value){
  if(typeof value!=="string")return null;
  if(mode==="doi"){
    const doi=doiOf(value);
    return doi?{mode,value:doi}:null;
  }
  const title=value.trim();
  if(mode!=="title"||title.length<4||title.length>160||!/\p{L}/u.test(title)||
    /[\p{Cc}\p{Cf}\u2028\u2029@]|:\/\/|www\./iu.test(title))return null;
  return {mode,value:title};
}
export function titleMatch(a,b){
  const normalize=s=>s.normalize("NFC").trim().toLowerCase().replace(/\s+/gu," ");
  return !!a.trim()&&normalize(a)===normalize(b);
}
export function citation(row){
  return [row.authors,row.year?"("+row.year+")":"",row.title,row.journal||row.publisher,"https://doi.org/"+row.doi].filter(Boolean).join(" · ");
}
// Scan the loaded text, independently of the chapter windows. A quote cannot
// straddle video cues because each cue has an independent clock and text.
export function locate(text,cues,query=""){
  const hits=[];
  const quote=query.trim();
  const blocks=cues.length?cues:[{text}];
  for(const [cue,block] of blocks.entries()){
    const data=block.text;
    const matches=quote?null:data.matchAll(/\b10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi);
    let pos=0,paragraph=1,offset=0;
    while(true){
      const match=matches?.next().value;
      const start=quote?data.indexOf(quote,pos):match?.index;
      if(start===undefined||start<0)break;
      let found=quote||match[0];
      pos=start+found.length;
      if(!quote){
        found=found.replace(/[.;:]+$/,"");
        if(found.length>180)continue;
        while(found.endsWith(")")&&found.split(")").length>found.split("(").length)found=found.slice(0,-1);
        if(!doiOf(found))continue;
      }
      paragraph+=(data.slice(offset,start).match(/\r?\n(?:[ \t]*\r?\n)+/g)||[]).length;
      offset=start;
      if(hits.length>=100)return {hits,more:true};
      hits.push({index:hits.length,paragraph:cues.length?cue+1:paragraph,start,end:start+found.length,text:found,
        kind:"Passage",lead:found,...(cues.length?{seconds:block.start,cue}:{})});
    }
  }
  return {hits,more:false};
}
