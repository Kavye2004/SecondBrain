// Offline preview and isolated browser fixture only.
export function sampleMetadata(c,rows){
 const row=rows.find(r=>r.id===c.id);
 if(!row)return {error:{code:"NOT_FOUND"}};
 row.version??=0;
 if(c.op==="edit"){
   if(c.version!==row.version)return {error:{code:"CHANGED"}};
   for(const key of ["tags","summary"]){
     if(!(key in c))continue;
     const lock=key+"_manual",saved="suggested_"+key;
     if(!row[lock])row[saved]=row[key];
     row[lock]=c[key]!==null;
     row[key]=row[lock]?c[key]||null:row[saved];
     if(!row[lock])row[saved]=null;
   }
   row.version++;
 }
 return {id:c.id,version:row.version,summary:row.summary??null,tags:row.tags,manualSummary:!!row.summary_manual,
   manualTags:!!row.tags_manual,suggestedSummary:row.suggested_summary??null,suggestedTags:row.suggested_tags??null};
}
