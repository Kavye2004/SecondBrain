const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function check(value) {
  if (!value) throw new Error("Invalid relationship data.");
}

// Strip unknown properties at both boundaries. Neither vectors nor text belong here.
export function parseRelations(data) {
  const {indexed, limited, links} = data ?? {};
  check(Number.isInteger(indexed) && indexed >= 0 && indexed <= 200);
  check(typeof limited === "boolean" && (!limited || indexed === 200));
  check(Array.isArray(links) && links.length <= indexed * 2);
  const seen = new Set();
  const degrees = new Map();
  const result = links.map(({a,b,score,same}) => {
    check(typeof a === "string" && typeof b === "string" && uuid.test(a) && uuid.test(b) && a < b);
    check(Number.isFinite(score) && score >= 0.65 && score <= 1 && typeof same === "boolean");
    check(!seen.has(a+b));
    seen.add(a+b);
    for (const id of [a,b]) {
      const degree = (degrees.get(id) ?? 0)+1;
      check(degree <= 4);
      degrees.set(id,degree);
    }
    return {a,b,score,same};
  });
  check(degrees.size <= indexed);
  return {indexed,limited,links:result};
}
