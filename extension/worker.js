import {valid,review,canClaim} from "./policy.mjs";
const cache=chrome.storage.session;
const key=id=>"clip-"+id;
async function forget(name){
 await cache.remove(name);
 await chrome.alarms.clear(name);
}
chrome.tabs.onRemoved.addListener(id=>void forget(key(id)));
chrome.alarms.onAlarm.addListener(alarm=>void cache.remove(alarm.name));
async function openReview(clip){
 if(!valid(clip))throw Error("Invalid clip");
 const tab=await chrome.tabs.create({url:"about:blank",active:false});
 const nonce=crypto.randomUUID(),name=key(tab.id),expires=Date.now()+120000;
 const destination=review+"#"+chrome.runtime.id+"."+nonce;
 try{
   await chrome.alarms.create(name,{when:expires});
   await cache.set({[name]:{tab:tab.id,destination,nonce,expires,clip}});
   await chrome.tabs.update(tab.id,{active:true,url:destination});
 }catch(e){
   await forget(name);
   await chrome.tabs.remove(tab.id).catch(()=>{});
   throw e;
 }
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL("popup.html")||message?.type!=="review")return;
 openReview(message.clip).then(()=>reply(true),()=>reply(false));
 return true;
});
const inUse=new Set();
chrome.runtime.onMessageExternal.addListener((message,sender,reply)=>{
 if(!sender.tab?.id||sender.frameId!==0||message?.type!=="claim")return;
 const name=key(sender.tab.id);
 if(inUse.has(name)){reply(null);return}
 inUse.add(name);
 (async()=>{
   const entry=(await cache.get(name))[name];
   if(!canClaim(entry,message,sender))return null;
   await forget(name);
   return entry.clip;
 })().then(reply,()=>reply(null)).finally(()=>inUse.delete(name));
 return true;
});
