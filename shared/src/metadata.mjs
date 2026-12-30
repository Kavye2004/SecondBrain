export function parseTags(text){
  const tags=[],seen=new Set();
  for(const piece of text.split(/[,\n]/)){
    const tag=piece.trim().replace(/^#+/,"").trim().normalize("NFC");
    if(!tag)continue;
    if([...tag].length>48||/[\p{Cc}\p{Cs}]/u.test(tag))throw Error("Keep each tag to 48 characters and remove control characters.");
    const key=tag.toLowerCase();
    if(!seen.has(key)){seen.add(key);tags.push(tag)}
  }
  if(tags.length>24)throw Error("Use up to 24 tags.");
  return tags;
}
export function metadataCommand(c){
  if(!c||typeof c!=="object"||Array.isArray(c)||typeof c.id!=="string"||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(c.id))return false;
  const keys=Object.keys(c);
  if(c.op==="read")return keys.length===2;
  if(c.op!=="edit"||!Number.isInteger(c.version)||c.version<0||c.version>=2147483647||
    !keys.some(k=>k==="summary"||k==="tags")||keys.some(k=>!["op","id","version","summary","tags"].includes(k)))return false;
  if(Object.hasOwn(c,"summary")&&c.summary!==null&&
     (typeof c.summary!=="string"||c.summary.length>4000||/[\0\p{Cs}]/u.test(c.summary)))return false;
  if(Object.hasOwn(c,"tags")&&c.tags!==null){
    if(!Array.isArray(c.tags)||c.tags.length>24||c.tags.some(v=>typeof v!=="string"))return false;
    try{return JSON.stringify(parseTags(c.tags.join(",")))===JSON.stringify(c.tags)}catch{return false}
  }
  return true;
}
