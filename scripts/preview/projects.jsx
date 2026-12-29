import {useState} from "react";
import {projectTree} from "../../shared/src/project-tree.mjs";
import {Icon} from "../../frontend/app/art";
import {ThemeToggle} from "../../frontend/app/theme-picker";
const owner="sample";
const seed=[
  ["exam","GATE CSE",null],["alg","Algorithms","exam"],["graph","Graph theory","alg"],
  ["paths","Shortest paths","graph"],["os","Operating systems","exam"],
  ["study","Study methods",null],["recall","Active recall","study"]
].map(([id,name,parent])=>({id,name,parent,owner}));
let sample=seed;
export function Projects({items}){
  const [rows,update]=useState(sample);
  const [id,select]=useState("alg");
  const [name,rename]=useState("");
  const [include,toggle]=useState(true);
  const tree=projectTree(rows,owner);
  const path=tree.path(id);
  const node=path.at(-1);
  const branch=tree.scope(id,true);
  const scope=tree.scope(id,include);
  const files=items.filter((x,i)=>scope.includes(["study","recall","recall","study","study","os","graph","paths","os","alg"][i]));
  function commit(next){sample=next;update(next)}
  function create(root){
    if(!name.trim())return;
    const key="p"+rows.length;
    commit(tree.create(key,name,root?null:id));select(key);rename("");
  }
  return <main className="projectDemo">
    <style>{`
     .projectDemo{min-height:100dvh;background:var(--pane);color:var(--ink);padding:4vh 5vw 10vh}
     .projectDemo .projectTop{display:flex;align-items:center;justify-content:space-between;gap:10px}
     .projectDemo section{max-width:1050px;margin:auto}
     .projectDemo h1{font-size:clamp(26px,4vw,42px);letter-spacing:-.05em;font-weight:680;margin:20px 0 2px}
     .projectDemo h2{font-size:24px;letter-spacing:-.045em;font-weight:660;margin:12px 0}
     .projectDemo h3{font-size:14px;font-weight:600;margin:20px 0 6px}
     .projectDemo small,.projectDemo p{color:var(--dim);font-size:14px}
     .projectDemo .ptColumns{display:grid;grid-template-columns:34% minmax(0,1fr);margin-top:24px;background:var(--bg);border:1px solid var(--line);border-radius:18px}
     .projectDemo .ptColumns>*{min-width:0;padding:clamp(14px,2vw,28px);overflow-wrap:anywhere}
     .projectDemo .ptColumns aside{border-right:1px solid var(--line);max-height:66vh;overflow:auto}
     .projectDemo aside button{display:flex;align-items:center;gap:8px;text-align:left;border-radius:9px;width:100%;min-height:40px;color:var(--text);margin-block:2px}
     .projectDemo svg{flex:none;width:18px;height:18px}
     .projectDemo aside button:hover,.projectDemo aside button[aria-current=true]{background:var(--tint);color:var(--soft)}
     .projectDemo article nav button,.projectDemo .projectTop a{color:var(--accent);font-size:14px;font-weight:570}
     .projectDemo .actions15{display:flex;flex-wrap:wrap;gap:9px;margin:9px 0}
     .projectDemo .actions15 button{font-size:14px;padding:9px 13px}
     .projectDemo .deep{display:flex;align-items:center;gap:8px;font-size:14px;margin:10px 0}
     .projectDemo .deep input{width:17px;height:17px;accent-color:var(--action);margin:0}
     .projectDemo .row15{display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:9px;min-height:38px;color:var(--text);font-size:14px}
     @media(max-width:700px){.projectDemo .ptColumns{display:block}.projectDemo .ptColumns aside{max-height:28vh;border-bottom:1px solid var(--line);border-right:0}.projectDemo input,.projectDemo select{font-size:16px}}
    `}</style>
    <section>
      <div className="projectTop"><a href="#/chat">← Chat</a><small>SecondBrain · Part 15 preview</small><ThemeToggle/></div>
      <h1>Projects</h1><p>Try nesting and moving sample projects. Reload to reset.</p>
      <div className="ptColumns">
        <aside aria-label="Project tree">{tree.order.map(r=>
          <button key={r.id} aria-current={r.id===id} onClick={()=>select(r.id)} style={{paddingLeft:Math.min(r.depth,6)*16+9}}>
            <Icon name="folder"/>{r.name}</button>)}</aside>
        <article>
          <nav aria-label="Project path">{path.map((r,i)=><span key={r.id}>{i>0?" / ":""}<button onClick={()=>select(r.id)}>{r.name}</button></span>)}</nav>
          <h2>{node.name}</h2>
          <form onSubmit={e=>{e.preventDefault();create(false)}}>
            <input maxLength={90} placeholder="Project name" aria-label="Project name" value={name} onChange={e=>rename(e.target.value)}/>
            <div className="actions15"><button className="primary" disabled={!name.trim()}>Add subproject</button>
              <button type="button" className="outline" disabled={!name.trim()} onClick={()=>create(true)}>New top-level project</button></div>
          </form>
          <h3>Move this project to</h3>
          <select aria-label="Move this project to" value={node.parent??""} onChange={e=>commit(tree.move(id,e.target.value||null))}>
            <option value="">Top level</option>
            {tree.order.filter(row=>!branch.includes(row.id)).map(row=><option key={row.id} value={row.id}>
              {tree.path(row.id).map(x=>x.name).join(" / ")}</option>)}
          </select>
          <h3>Files · {files.length}</h3>
          <label className="deep"><input type="checkbox" checked={include} onChange={e=>toggle(e.target.checked)}/> Include subprojects</label>
          {files.map(f=><div className="row15" key={f.id}><Icon name={f.type}/>{f.title}</div>)}
          {!files.length&&<p>No sample files here yet.</p>}
        </article>
      </div>
    </section>
  </main>;
}
