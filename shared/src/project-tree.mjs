// Shared hierarchy validation for Projects. Writes are authorized and serialized by migration 0020.
export function projectTree(rows,owner){
  if(typeof owner!=="string"||!owner)throw Error("An owner is required.");
  const nodes=new Map(),children=new Map();
  for(const row of rows){
    if(row.owner!==owner)continue;
    if(!row.id||nodes.has(row.id))throw Error("Invalid project ID.");
    nodes.set(row.id,row);
    if(!children.has(row.parent))children.set(row.parent,[]);
    children.get(row.parent).push(row.id);
  }
  const requireNode=id=>{
    const node=nodes.get(id);
    if(!node)throw Error("Project unavailable.");
    return node;
  };
  const seen=new Set(),order=[];
  const pending=(children.get(null)??[]).map(id=>({id,depth:0})).reverse();
  while(pending.length){
    const {id,depth}=pending.pop();
    if(seen.has(id))throw Error("Cyclic project structure.");
    seen.add(id);
    order.push({...requireNode(id),depth});
    const list=children.get(id)??[];
    for(let i=list.length-1;i>=0;i--)pending.push({id:list[i],depth:depth+1});
  }
  if(seen.size!==nodes.size)throw Error("Missing parent or cyclic project structure.");
  function path(id){
    const trail=[];
    while(id!==null){
      const row=requireNode(id);
      trail.push(row);
      id=row.parent;
    }
    return trail.reverse();
  }
  function scope(id,includeNested=false){
    requireNode(id);
    const ids=[id];
    if(includeNested)for(let i=0;i<ids.length;i++)for(const child of children.get(ids[i])??[])ids.push(child);
    return ids;
  }
  return {order,path,scope,
    create(id,name,parent=null){
      if(parent!==null)requireNode(parent);
      if(!id||rows.some(r=>r.id===id)||!name.trim())throw Error("Enter a project name and a new ID.");
      return [...rows,{id,name:name.trim(),parent,owner}];
    },
    move(id,parent){
      requireNode(id);
      if(path(parent).some(p=>p.id===id))throw Error("Choose a parent outside this project.");
      return rows.map(row=>row.id===id&&row.owner===owner?{...row,parent}:row);
    },
  };
}

const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
export function projectCommand(c){
  if(!c||typeof c!=="object"||Array.isArray(c))return false;
  const fields={list:[],create:["parent","name"],rename:["id","name"],move:["id","parent"],
    trash:["id"],restore:["id","parent","name"],files:["ids","parent"],chats:["ids","parent"],search:["id","nested","query"]};
  if(typeof c.op!=="string"||!Object.hasOwn(fields,c.op))return false;
  const keys=fields[c.op];
  if(!keys.every(k=>Object.hasOwn(c,k))||Object.keys(c).length!==keys.length+1)return false;
  if("id" in c&&!uuid(c.id)||"parent" in c&&c.parent!==null&&!uuid(c.parent))return false;
  if("name" in c&&(typeof c.name!=="string"||!c.name.trim()||c.name.length>90||/\p{Cc}/u.test(c.name)))return false;
  if("ids" in c&&(!Array.isArray(c.ids)||!c.ids.length||c.ids.length>100||!c.ids.every(uuid)||new Set(c.ids).size!==c.ids.length))return false;
  return c.op!=="search"||typeof c.nested==="boolean"&&typeof c.query==="string"&&!!c.query.trim()&&c.query.length<=500;
}
export function validProject(p){
  return !!p&&typeof p==="object"&&Object.keys(p).length===2&&uuid(p.id)&&typeof p.nested==="boolean";
}
