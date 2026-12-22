import { embedText } from "@second-brain/shared/src/embeddings.mjs";

// PostgreSQL substr counts Unicode code points. The model and JS use UTF-16.
export function splitPassages(text: string) {
  if (text.length <= 1200) return [];
  const rows: {pos:number; size:number; body:string}[] = [];
  let start = 0, pos = 0;
  while (start < text.length) {
    let end = Math.min(start + 1200, text.length);
    if (end < text.length) {
      const tail = text.slice(end - 300, end);
      const boundary = Math.max(tail.lastIndexOf(". "), tail.lastIndexOf("\n"));
      if (boundary >= 0) end -= tail.length - boundary - 1;
      else if (/[\uD800-\uDBFF]/.test(text[end-1])) end--;
    }
    const body = text.slice(start,end);
    if (body.trim()) rows.push({pos, size:Array.from(body).length, body});
    if (rows.length > 256) throw Error("Document exceeds 256 passages. Item vector retained.");
    if (end === text.length) break;
    let next = end - 180;
    if (/[\uDC00-\uDFFF]/.test(text[next])) next--;
    pos += Array.from(text.slice(start,next)).length;
    start = next;
  }
  return rows;
}

export async function encodePassages(rows: ReturnType<typeof splitPassages>, embed = embedText) {
  const result = [];
  for (const {pos,size,body} of rows) {
    const embedding = await embed(body, "document");
    result.push({pos,size,embedding:JSON.stringify(embedding)});
  }
  return result;
}
