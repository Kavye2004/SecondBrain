// No credentials, browser binaries or database. Exercises the actual shared disclosure.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React,{ act } from "react";
import { createRoot } from "react-dom/client";
const {window}=new JSDOM('<div id="root"></div>',{url:"https://example.invalid"});
const {document}=window;
Object.assign(globalThis,{window,document,React,IS_REACT_ACT_ENVIRONMENT:true,
  innerWidth:360,innerHeight:740,requestAnimationFrame:fn=>setTimeout(fn,0)});
const {RowActions}=await import("../frontend/app/row-actions.tsx");
const root=createRoot(document.getElementById("root"));
const calls=[];
const common={title:"Repeated title",resource:"item",description:"Video",reset:true};
async function render(){
  await act(async()=>root.render(["ready","failed"].map(id=>React.createElement(RowActions,{
    key:id,id,...common,rename:async value=>{calls.push([id,value])},remove:async()=>{calls.push([id,"delete"])}
  }))));
}
const sheet=()=>document.querySelector(".actionSheet");
const click=async el=>act(async()=>el.click());
const action=name=>Array.from(sheet().querySelectorAll("button")).find(el=>el.textContent===name);
for(const native of [true,false]){
  window.HTMLDialogElement.prototype.showModal=native?function(){this.open=true}:undefined;
  window.HTMLDialogElement.prototype.close=function(){this.open=false};
  await render();
  const buttons=document.querySelectorAll(".rowDots");
  assert.equal(buttons.length,2);
  await click(buttons[1]);await click(action("Move to Trash"));assert.match(sheet().textContent,/failed/);
  await click(action("Cancel"));assert.equal(sheet(),null);assert.equal(calls.length,0);
  await click(buttons[0]);await click(action("Rename"));assert.equal(sheet().querySelector("input").maxLength,120);
  await click(action("Use original title"));assert.deepEqual(calls.pop(),["ready",null]);
  await click(buttons[1]);await click(action("Move to Trash"));
  const confirm=action("Move to Trash");
  await act(async()=>{confirm.click();confirm.click()});
  assert.deepEqual(calls.splice(0),[["failed","delete"]]);
  await click(buttons[0]);
  await act(async()=>sheet().dispatchEvent(new window.KeyboardEvent("keydown",{key:"Escape",bubbles:true})));
  assert(!sheet());
  const original=globalThis.requestAnimationFrame;
  const frames=[];
  globalThis.requestAnimationFrame=fn=>frames.push(fn);
  await click(buttons[0]);await click(action("Move to Trash"));await click(action("Cancel"));
  const input=document.createElement("textarea");
  document.body.append(input);
  input.focus();
  frames.forEach(fn=>fn());
  assert.equal(document.activeElement,input,"Closing a menu must not steal focus from a new draft");
  input.remove();
  globalThis.requestAnimationFrame=original;
}
await act(async()=>root.unmount());
console.log("Row actions passed for native and fallback dialogs.");
