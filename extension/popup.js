import {allowed,valid} from "./policy.mjs";
const status=document.querySelector("p"),buttons=[...document.querySelectorAll("button")];
const lock=value=>buttons.forEach(b=>b.disabled=value);
const active=async()=> (await chrome.tabs.query({active:true,currentWindow:true}))[0];
lock(true);
const tab=await active().catch(()=>null);
if(!tab?.id||!allowed(tab.url)||tab.incognito){
 status.textContent="Open a regular HTTP or HTTPS page to clip.";
}else{
 const url=new URL(tab.url);
 const title=(tab.title||url.hostname).replace(/[\x00-\x1f\x7f-\x9f]/g," ").trim().slice(0,120);
 document.querySelector("#site").textContent=url.hostname;
 document.querySelector("#title").textContent=title;
 const unchanged=async()=>{
   const current=await active();
   return current?.id===tab.id&&current.windowId===tab.windowId&&current.url===tab.url&&!current.pendingUrl;
 };
 for(const button of buttons)button.onclick=async()=>{
  lock(true);
  status.textContent="Preparing your review…";
  const kind=button.dataset.kind;
  try{
    if(!await unchanged())throw Error();
    let body="";
    if(kind==="text"){
      const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        if(document.activeElement?.closest("input,textarea,[contenteditable=true]"))return "";
        return window.getSelection()?.toString().trim().slice(0,50001)||"";
      }});
      body=frame.result;
      if(!body){status.textContent="Highlight a passage on the page first, then reopen Clipper.";return}
    }
    if(kind==="image")body=await chrome.tabs.captureVisibleTab(tab.windowId,{format:"jpeg",quality:88});
    if(!await unchanged())throw Error();
    const clip={kind,title,url:tab.url,body};
    if(!valid(clip)){status.textContent="This clip is too large. Select less text or reduce the window size.";return}
    if(!await chrome.runtime.sendMessage({type:"review",clip}))throw Error();
    window.close();
  }catch{status.textContent="Could not clip this tab. Reopen Clipper on the original page."}
  finally{lock(false)}
 };
 lock(false);
}
