// Tiny deterministic workspace for the standalone HTML and local browser tests.
const id=n=>"12345678-1234-4234-8234-"+String(n).padStart(12,"0");
const demo=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="),c=>c.charCodeAt(0));
export function sampleExport(c){
 const created_at="2027-01-01T07:00:00Z";
 const items=["Retrieval practice","The spacing effect","Study diagram","Old revision plan"].slice(0,c.trash?4:3)
   .map((title,i)=>({id:id(i+1),project_id:id(6),title,created_at,status:"ready",bin:i===3,source_type:i===2?"image":"text",original:i===2,bytes:i===2?demo.length:null}));
 if(c.op==="index")return {schema:"secondbrain.workspace/1",sample:true,started_at:created_at,profile:{first_name:"Mira"},
  projects:[{id:id(5),name:"Study methods",parent_id:null},{id:id(6),name:"Recall",parent_id:id(5)}],
  collections:[{id:id(7),name:"Exam essentials",archived:false,files:[id(1)],chats:[id(8)]}],
  items,chats:[{id:id(8),project_id:id(6)}],kept_pairs:[]};
 if(c.op==="chat")return {id:id(8),custom_title:"Memory and recall",created_at,pinned:true,project_id:id(6),context_ids:[],
   turns:[{question:"How do I start?",result:{answer:"Start with one question and try answering from memory.",citations:[{item_id:id(1)}]}}]};
 if(c.op==="file")return demo;
 const row=items.find(i=>i.id===c.id);
 return {...row,has_original:row.original,file_size_bytes:row.bytes,extracted_text:["Recall an idea before checking your notes. अभ्यास","Repeat after a day, then after a week.","Sample image · 1 pixel","Last term’s review plan"][items.indexOf(row)],
   tags:["study"],summary:"A sample record for your offline export.",...(c.vectors?{search:{dimensions:768,embedding:[1,...Array(767).fill(0)],passages:[]}}:{})};
}
