// Small generated fixture with a real page tree, streams, and xref table.
export function makeTextPdf(pages: string[]): Uint8Array {
  const ids = pages.map((_, index) => 4 + 2 * index);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${ids.map(id => `${id} 0 R`).join(" ")}] /Count ${ids.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const [index, text] of pages.entries()) {
    const stream = text ? `BT /F1 12 Tf 72 700 Td (${text}) Tj ET\n` : "";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${ids[index] + 1} 0 R >>`,
      `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
    );
  }

  let pdf = "%PDF-1.7\n";
  const offsets = objects.map((object, index) => {
    const offset = Buffer.byteLength(pdf);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

// Generated from makeTextPdf(["A private test document."]) using pypdf AES-256.
export const passwordPdf = Buffer.from(
  "JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwK" +
  "L1R5cGUgL1BhZ2VzCi9LaWRzIFsgMyAwIFIgXQovQ291bnQgMQo+PgplbmRvYmoKMyAwIG9iago8PAovVHlwZSAvUGFnZQovUGFy" +
  "ZW50IDIgMCBSCi9NZWRpYUJveCBbIDAgMCA2MTIgNzkyIF0KL1Jlc291cmNlcyA8PAovRm9udCA8PAovRjEgNCAwIFIKPj4KPj4K" +
  "L0NvbnRlbnRzIDUgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQovQmFzZUZvbnQg" +
  "L0hlbHZldGljYQo+PgplbmRvYmoKNSAwIG9iago8PAovTGVuZ3RoIDgwCj4+CnN0cmVhbQrjZK6PrQCqFJ3UmEtfd7rgeW59a0Iv" +
  "uzV4+Ky9XpmT93yAVXTrt76OhrbtHTPGsaeCKa3LA5PAL2m2y/54op5ZD3M9u05FUkLQppOPPedpwwplbmRzdHJlYW0KZW5kb2Jq" +
  "CjYgMCBvYmoKPDwKL1YgNQovUiA2Ci9MZW5ndGggMjU2Ci9QIDQyOTQ5NjcyOTIKL0ZpbHRlciAvU3RhbmRhcmQKL08gPGE3NmRh" +
  "ZDkwYjk0YWI4YzQ4MTQxNmMwMjQ4MTUzY2IxMDQ0YTAxNDdhNWM4ZGYyNTk4ZDFlZTM5NjZlMWIwNWE0NmU3ZjNjNTI5YjAyODQw" +
  "ZDE5ODk2OWQyOTI5ZDEyNz4KL1UgPDAwNzg3N2M3ZDNkZDgwZjYwNDllZjczMGZhY2UyYzIzMDcwNTcwYmJiZTdkNDA5YmM2MTY1" +
  "ZDZhMjc0ZDNmNGExMzBhOTU3YmIyNjRlYWU5YmM1NjMwNzhiZmE5MzUwMj4KL0NGIDw8Ci9TdGRDRiA8PAovQXV0aEV2ZW50IC9E" +
  "b2NPcGVuCi9DRk0gL0FFU1YzCi9MZW5ndGggMzIKPj4KPj4KL1N0bUYgL1N0ZENGCi9TdHJGIC9TdGRDRgovT0UgPGI3YzBiY2Yw" +
  "MjUwM2ZhZDZlZTViYWZmZTVkNWE3MGJiOThhZGNlZjVlYWZiNTU1YTRkN2E0OGJjMGFjYWE1Zjc+Ci9VRSA8M2Y3ODRlM2YyZTY1" +
  "NDM2ZjUwMWU1ZDQyODEyNTgwMDY1Njg5YWViZmUxY2FhOTJlYmM4MjczNzZlODM4OGUwNz4KL1Blcm1zIDxkYzdlMWU1ZjU5M2E5" +
  "MTQzNGQzZDYxZjEyOTlmYzgwZj4KPj4KZW5kb2JqCnhyZWYKMCA3CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNSAwMDAw" +
  "MCBuIAowMDAwMDAwMDY0IDAwMDAwIG4gCjAwMDAwMDAxMjMgMDAwMDAgbiAKMDAwMDAwMDI1MSAwMDAwMCBuIAowMDAwMDAwMzIx" +
  "IDAwMDAwIG4gCjAwMDAwMDA0NTEgMDAwMDAgbiAKdHJhaWxlcgo8PAovU2l6ZSA3Ci9Sb290IDEgMCBSCi9JRCBbIDwzNDM4MzQz" +
  "ODMyMzM2MjM5MzAzMTY2NjQ2NTM4Mzg2MzY2MzEzMDM3NjM2MTYzMzA2NjMxMzY2NDYxMzkzMzY1PiA8MzQzODM0MzgzMjMzNjIz" +
  "OTMwMzE2NjY0NjUzODM4NjM2NjMxMzAzNzYzNjE2MzMwNjYzMTM2NjQ2MTM5MzM2NT4gXQovRW5jcnlwdCA2IDAgUgo+PgpzdGFy" +
  "dHhyZWYKMTAwNgolJUVPRgo=",
  "base64",
);
