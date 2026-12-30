// Keep anchors in UTF-16 offsets, the same units used by String.slice in the reader.
// A saved video cue is its own source. Never infer media times or PDF page numbers.
const pageSize = 6;
const compact = (s, n) => {
  if (s.length <= n) return s;
  let end = n;
  if (/[\uD800-\uDBFF]/.test(s[end-1])) end--;
  const space = s.lastIndexOf(" ", end);
  return s.slice(0, space > n * 0.6 ? space : end);
};
export const classify = text => {
  if (/\b(?:for example|example|for instance|e\.g\.|illustration)\b|उदाहरण|मिसाल/iu.test(text)) return "Example";
  if (/\b(?:is defined as|refers to|means|definition|is an?|are the)\b|कहते हैं|का अर्थ|परिभाषा/iu.test(text)) return "Definition";
  return "Passage";
};

export function studyPassages(source) {
  const rows = [];
  function push(text, start, paragraph, cue, seconds) {
    const left = text.trimStart();
    const value = left.trimEnd();
    if (!value) return;
    const pos = start + text.length - left.length;
    const first = value.split(/(?<=[.!?।。！？])\s+|\n/u,1)[0];
    const kind = classify(value);
    rows.push({index:rows.length, paragraph, start:pos, end:pos+value.length, text:value,
      lead:compact(first,200), kind, ...(cue===undefined ? {} : {cue,seconds})});
  }
  function split(value, start, paragraph, cue, seconds) {
    let i = 0;
    while (i < value.length) {
      let end = Math.min(i+640,value.length);
      if (end < value.length) {
        const segment = value.slice(i,end);
        const breaks = [...segment.matchAll(/[.!?।。！？]\s/gu)];
        const last = breaks.at(-1)?.index ?? -1;
        const space = Math.max(segment.lastIndexOf(" "),segment.lastIndexOf("\n"));
        if (last>=235) end=i+last+1;
        else if (space>=320) end=i+space+1;
        if (/[\uD800-\uDBFF]/.test(value[end-1])) end--;
      }
      push(value.slice(i,end),start+i,paragraph,cue,seconds);
      i=end;
    }
  }
  const cues=source.video_cues;
  if (source.source_type==="video" && Array.isArray(cues) && cues.length &&
    cues.every(c=>c && Number.isFinite(c.start) && c.start>=0 && c.start<c.end &&
      Number.isFinite(c.end) && typeof c.text==="string" && c.text.trim())) {
    cues.forEach((c,i)=>split(c.text,0,i+1,i,c.start));
  } else {
    const text=source.extracted_text ?? "";
    let cursor=0, paragraph=1;
    for(const separator of text.matchAll(/\r?\n(?:[ \t]*\r?\n)+/g)){
      if(separator.index>cursor)split(text.slice(cursor,separator.index),cursor,paragraph++);
      cursor=separator.index+separator[0].length;
    }
    split(text.slice(cursor),cursor,paragraph);
  }
  return rows;
}

// A short selection from the beginning, middle and end. Text is never paraphrased.
function highlights(rows) {
  const selected=[];
  const count=Math.min(3,rows.length);
  for(let i=0;i<count;i++){
    const bucket=rows.slice(Math.floor(i*rows.length/count), Math.floor((i+1)*rows.length/count));
    const score = r => Math.min(r.lead.length,80)+(r.kind==="Passage"?0:30);
    const best=bucket.reduce((a,b)=>score(a)>=score(b)?a:b);
    if (!selected.some(x=>x.lead===best.lead)) selected.push(best);
  }
  return selected;
}

export function studyGuide(rows, page=0, query="") {
  const term=query.trim().toLowerCase();
  const matches=term ? rows.filter(row=>row.text.toLowerCase().includes(term)) : rows;
  const pages=Math.ceil(matches.length/pageSize);
  const current=Math.max(0,Math.min(page,pages-1));
  const start=pageSize*current;
  return {total:rows.length, matched:matches.length, page:current, pages,
    overview:term||current?[]:highlights(rows), passages:matches.slice(start,start+pageSize)};
}
