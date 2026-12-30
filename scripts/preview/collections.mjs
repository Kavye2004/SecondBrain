// In-memory sample adapter only. Never imported by production code.
export function sampleCollections(initial=[]){
 const groups=structuredClone(initial),receipts=new Map();
 return function(cmd,items,sessions){
  const {op,name}=cmd;
  const chats=sessions.map(s=>({id:s.id,title:s.custom_title??s.title,date:s.created_at}));
  for(const g of groups){
   g.files=g.files.filter(id=>items.some(i=>i.id===id));
   g.chats=g.chats.filter(id=>chats.some(i=>i.id===id));
  }
  let g=groups.find(x=>x.id===cmd.id);
  if(name&&groups.some(x=>x!==g&&x.name.toLowerCase()===name.toLowerCase()))return {error:{code:"NAME_TAKEN"}};
  let receipt,duplicate;
  if(["drop","drop-new","undo-drop"].includes(op)){
    const {kind,entry}=cmd;
    const invalid={error:{code:"SELECTION_CHANGED"}};
    if(!(kind==="files"?items:chats).some(x=>x.id===entry))return invalid;
    if(op==="drop-new"){
      g={id:crypto.randomUUID(),name,archived:false,files:[],chats:[]};groups.push(g);
    }
    if(!g||g.archived)return invalid;
    const key=[g.id,kind,entry].join("/");
    if(op==="undo-drop"){
      if(!cmd.receipt||receipts.get(key)!==cmd.receipt)return invalid;
      g[kind]=g[kind].filter(id=>id!==entry);receipts.delete(key);
    }else if(g[kind].includes(entry))duplicate=true;
    else{g[kind].push(entry);receipt=crypto.randomUUID();receipts.set(key,receipt)}
  }else if(op==="create"){
    g={id:crypto.randomUUID(),name,archived:false,files:cmd.files,chats:cmd.chats};groups.push(g);
  }else if(op!=="list"){
    if(!g)return {error:{code:"SELECTION_CHANGED"}};
    if(op==="remove")for(const k of ["files","chats"])for(const id of cmd[k])receipts.delete([g.id,k,id].join("/"));
    if(op==="rename")g.name=name;
    if(op==="archive"||op==="restore")g.archived=op==="archive";
    if(op==="add"||op==="remove")for(const k of ["files","chats"])
      g[k]=op==="add"?[...new Set([...g[k],...cmd[k]])]:g[k].filter(id=>!cmd[k].includes(id));
  }
  return {receipt,duplicate,changed:g?.id??null,groups:groups.sort((a,b)=>a.name.localeCompare(b.name)),chats};
 };
}
