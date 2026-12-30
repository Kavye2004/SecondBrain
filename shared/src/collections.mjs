const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const ids=a=>Array.isArray(a)&&a.length<=100&&a.every(uuid)&&new Set(a.map(v=>v.toLowerCase())).size===a.length;
const label=v=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=80&&!/[\p{Cc}\p{Cs}]/u.test(v);

export function collectionCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c))return false;
 const exact=(...keys)=>Object.keys(c).length===keys.length+1&&keys.every(key=>Object.hasOwn(c,key));
 const selection=()=>ids(c.files)&&ids(c.chats)&&c.files.length+c.chats.length<=100;
 const entry=()=>uuid(c.entry)&&(c.kind==="files"||c.kind==="chats");
 switch(c.op){
  case "drop":return exact("id","kind","entry")&&uuid(c.id)&&entry();
  case "drop-new":return exact("name","kind","entry")&&label(c.name)&&entry();
  case "undo-drop":return exact("id","kind","entry","receipt")&&uuid(c.id)&&entry()&&uuid(c.receipt);
  case "list":return exact();
  case "create":return exact("name","files","chats")&&label(c.name)&&selection();
  case "rename":return exact("name","id")&&label(c.name)&&uuid(c.id);
  case "archive":case "restore":return exact("id")&&uuid(c.id);
  case "add":case "remove":return exact("id","files","chats")&&uuid(c.id)&&selection()&&c.files.length+c.chats.length>0;
  default:return false;
 }
}
