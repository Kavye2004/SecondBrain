// In-memory prototype for Part 15. Authorize writes in the database before enabling persistence.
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
