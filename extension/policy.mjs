export const review="http://localhost:3000/clip";
export function allowed(url){
 try{
  const u=new URL(url);
  return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password&&
    !["chromewebstore.google.com","chrome.google.com"].includes(u.hostname)&&url.length<=8192;
 }catch{return false}
}
export function valid(clip){
 if(!clip||!allowed(clip.url)||typeof clip.title!=="string"||clip.title.length>120||typeof clip.body!=="string")return false;
 if(clip.kind==="article")return clip.body==="";
 if(clip.kind==="text")return clip.body.length<=50000&&!!clip.body.trim();
 return clip.kind==="image"&&clip.body.length<5600000&&clip.body.startsWith("data:image/jpeg;base64,/9j/");
}
export function canClaim(entry,request,sender,now=Date.now()){
 return !!entry&&entry.expires>now&&sender?.frameId===0&&sender.tab?.id===entry.tab&&
   sender.origin===new URL(review).origin&&(sender.url===entry.destination||sender.url===review)&&request?.type==="claim"&&
   typeof request.nonce==="string"&&request.nonce===entry.nonce;
}
