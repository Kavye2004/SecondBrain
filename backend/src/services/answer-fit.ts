// A quotation can be accurate but answer the wrong question. This is a narrow
// veto on quantity-only replies to an explicit request for a categorical property.
const property = /\b(?:what|which)\s+(?:(?:is|are|was|were)\s+(?:the\s+)?)?(?:kind|type|category|class|species|variety|breed|genus|colou?r|material|brand|manufacturer|language|shape|flavou?r|style|origin|name|identity)\b/iu;
const quantity = /\b(?:\d+(?:[.,]\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|hundred|thousand)\b/iu;
const inventory = /\b(?:contains?|contained|holds?|held|has|have|had|counts?|totals?|includes?|there (?:are|is|were|was))\s+(?:about |around |exactly |over |only |nearly |a total of )?/iu;

export function quantityMismatch(question: string, answer: string) {
  if (!property.test(question) || !quantity.test(answer)) return false;
  const subject = new Set(question.toLowerCase().match(/[\p{L}\p{M}]+/gu));
  const clauses = answer.toLowerCase().split(/[.!?;\n]+(?:\s+|$)/u).filter(s => s.trim());
  return clauses.length > 0 && clauses.every(clause => {
    // Ignore a container's name before an inventory verb. An identifying
    // qualifier after the quantity (e.g. a material or a species) is meaningful.
    const parts = clause.split(inventory);
    return parts.slice(1).length ? parts.slice(1).every(countOnly) : countOnly(clause);
  });

  function countOnly(text: string) {
    if (!quantity.test(text)) return false;
    // A numbered category can be a valid classification.
    if (/\b(?:type|class|category|grade|model|series)\s+\d/iu.test(text)) return false;
    const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
    return words.every(word => subject.has(word) || quantity.test(word) ||
      /^(?:a|an|and|or|the|in|of|there|total|about|only|exactly|roughly|approximately|units?|items?|is|are|were|was|number|quantity)$/u.test(word));
  }
}
