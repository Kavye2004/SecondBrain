import {Icon} from "./art";
import type {Vertex} from "./graph";
import {describeMatch, type buildLayers} from "./relationships";

type LayerData = ReturnType<typeof buildLayers>;

export function RelatedList({node,graph,choose,hide}:{
  node:Vertex; graph:Map<string,Vertex>; choose:(key:string)=>void; hide:(key:string)=>void;
}) {
  const rows=[...(node.related??[])].sort((a,b)=>b[1].score-a[1].score);
  return <section className="relatedList">
    <h3>Related sources <span>{rows.length}</span></h3>
    {!rows.length && <p>No suggestions at this setting.</p>}
    {rows.map(([key,pair])=>{
      const title=graph.get(key)!.title;
      return <div className="relationRow" key={key}>
        <button onClick={()=>choose(key)}><strong dir="auto">{title}</strong>
          <em>{describeMatch(pair)} · {pair.score.toFixed(3)}</em>
        </button>
        <button className="icon" title="Hide link until leaving the map" aria-label={"Hide link to "+title}
          onClick={()=>hide(pair.a+pair.b)}><Icon name="close"/></button>
      </div>;
    })}
    {!!rows.length&&<p>Cosine similarity of indexed text. Check the originals before treating items as duplicates.</p>}
  </section>;
}

export function Groups({data,choose}:{data:LayerData; choose:(key:string)=>void}) {
  const review=data.links.filter(p=>p.same||p.score>=.95);
  return <div className="groups">
    <details><summary>Topic groups ({data.groups.length})</summary>
      <p>Sources connected by suggestions. Labels use shared tags or a central title.</p>
      {data.groups.map(group=><details key={group.members[0].key}>
        <summary>{group.label} · {group.members.length}</summary>
        {group.members.map(v=><button key={v.key} onClick={()=>choose(v.key)}>{v.title}</button>)}
      </details>)}
    </details>
    {!!review.length&&<details><summary>Review duplicates ({review.length})</summary>
      <p>Compare both sources. Nothing is merged or removed.</p>
      {review.map(pair=><div className="pair" key={pair.a+pair.b}>
        <em>{describeMatch(pair)} · {pair.score.toFixed(3)}</em>
        {[pair.a,pair.b].map(id=><button key={id} onClick={()=>choose("Source"+id)}>
          {data.graph.get("Source"+id)!.title}
        </button>)}
      </div>)}
    </details>}
  </div>;
}
