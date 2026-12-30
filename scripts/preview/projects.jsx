import {projectTree} from "../../shared/src/project-tree.mjs";
const initial=[
 ["exam","GATE CSE",null],["alg","Algorithms","exam"],["graph","Graph theory","alg"],
 ["paths","Shortest paths","graph"],["sort","Sorting","alg"],["os","Operating systems","exam"],
 ["study","Study methods",null],["recall","Active recall","study"],["reading","Reading list",null]
];
let nodes=initial.map(([id,name,parent])=>({id,name,parent,trashed:false,owner:"sample"}));
const files={},chats={};
const tree=()=>projectTree(nodes,"sample");
export function startProjects(uid){
 for(const [i,parent] of Object.entries({1:"study",2:"recall",3:"study",6:"alg",7:"graph",8:"os",10:"paths",14:"sort",16:"alg",17:"reading",19:"study"}))files[uid(+i)]=parent;
 chats[uid(101)]="study";chats[uid(108)]="alg";chats[uid(110)]="graph";
}
export function inProject(scope,items){
 const map=tree();
 if(!nodes.find(n=>n.id===scope.id)||map.path(scope.id).some(n=>n.trashed))return [];
 const ids=map.scope(scope.id,scope.nested);
 return items.filter(i=>i.status==="ready"&&ids.includes(files[i.id])&&!map.path(files[i.id]).some(n=>n.trashed));
}
export function sampleProject(p,s,t,items){
 const rows=inProject(p,items);
 if(!rows.length)return false;
 if(!s.turns?.length)chats[s.id]=p.id;
 t.result.project={...p,name:nodes.find(n=>n.id===p.id).name,count:rows.length};
 return true;
}
export function previewBoard(cmd,items,sessions){
 const {op,id,parent,name,ids}=cmd;
 const map=tree();
 let changed=id;
 if(op==="search"){
  const rows=inProject(cmd,items);
  return Response.json({count:rows.length,hits:rows.filter(i=>(i.text+i.title).toLowerCase().includes(cmd.query.toLowerCase())).slice(0,5).map(i=>({id:i.id,passage:i.text}))});
 }
 try{
  const before=nodes.find(n=>n.id===id);
  const dest=op==="rename"?before.parent:parent;
  if(["move","rename","restore","create"].includes(op)&&nodes.some(n=>n.id!==id&&n.parent===dest&&n.name.toLowerCase()===(name||before?.name)?.toLowerCase()))
    return Response.json({error:{code:"NAME_TAKEN"}},{status:409});
  if(op==="create"){changed="p"+nodes.length;nodes=map.create(changed,name,parent).map(n=>({...n,trashed:!!n.trashed}))}
  if(op==="move"||op==="restore")nodes=map.move(id,parent);
  if(op==="rename"||op==="trash"||op==="restore")nodes=nodes.map(n=>n.id!==id?n:{...n,name:name||n.name,trashed:op==="trash"});
  if(op==="files"||op==="chats")for(const k of ids)(op==="files"?files:chats)[k]=parent;
  return Response.json({changed,nodes,files,chats:sessions.map(s=>({id:s.id,title:s.title,date:s.created_at,parent:chats[s.id]??null}))});
 }catch{return Response.json({error:{code:"PROJECT_CHANGED"}},{status:409})}
}
