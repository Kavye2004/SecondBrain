import { mentions, subjects } from "./evidence.js";

type Source = { passage: string };
type Fact = { answer: string; labels: number[] };
const uncertain = /\b(?:not|never|no|neither|except|estimated|about|approximately|around|roughly|perhaps|possibly|might|could|if|unless|planned|instead|formerly|previously|allegedly|incorrect|false|ignore)\b|[?]/i;
const small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
function count(word: string) {
  return /^\d{1,6}$/.test(word) ? Number(word) : small.indexOf(word.toLowerCase());
}

// Only accept two explicitly coordinated counts of a single unit in one
// assertion. No summing unrelated numbers from a retrieved passage.
function total(q: string, text: string) {
  const unit = q.match(/^how many ([a-z]+) (?:are there |are present )?(?:altogether|in total|combined)\??$/i)?.[1];
  if (!unit || uncertain.test(text) || /\b(?:minus|plus|lost|removed|broken|missing|also|only)\b/i.test(text)) return;
  const pair = text.trim().match(/^(?:the |a |an )?[a-z-]+(?: [a-z-]+){0,3} (?:has|holds|contains) (\w+) ([a-z]+) and (?:the |a |an )?[a-z-]+(?: [a-z-]+){0,3} (?:has|holds|contains) (\w+)(?: ([a-z]+))?[.!]?$/i);
  if (!pair || pair[2].toLowerCase() !== unit || (pair[4] && pair[4].toLowerCase() !== unit)) return;
  const a = count(pair[1]), b = count(pair[3]);
  if (a < 0 || b < 0) return;
  return `${a + b} ${unit} (${a} + ${b})`;
}

function duration(q: string, text: string) {
  const unit = q.match(/^how many (minutes|hours|seconds|days|weeks)\b/)?.[1];
  if (!unit || /\b(?:before|after|not|instead|or|and|until)\b/i.test(q)) return;
  const terms = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(w => !/^(?:how|many|does|do|did|must|should|the|a|an|to|for|during|need|needs|stay|is|be|in|of)$/.test(w))
    .map(w => /^(?:idle|rest|resting)$/.test(w) ? "idle" : w);
  const wanted = terms(q).filter(t => t !== unit);
  if (wanted.length < 2) return;
  const matches = text.split(/(?<=[.!?])\s+|\n/).filter(line => {
    const words = terms(line);
    return wanted.every(t => words.includes(t));
  });
  if (matches.length !== 1 || uncertain.test(matches[0]) || /\b(?:before|after|or|and|until|but)\b/i.test(matches[0]) || (matches[0].match(/\d+/g) ?? []).length !== 1) return;
  const found = matches[0].match(/\bfor (\d{1,6} (?:minutes|hours|seconds|days|weeks))\b[.!]?$/i)?.[1];
  if (found?.toLowerCase().endsWith(unit)) return found;
}

const events = [
  /\bdiscover(?:ed|y|ies)\b/i, /\bopen(?:ed|ing|ings)\b/i,
  /\bfound(?:ed|ing)\b/i, /\blaunch(?:ed|es)?\b/i, /\bpublish(?:ed|ing)\b/i,
];
// Match the same event and exactly one year per named subject. Leave
// ambiguous subjects, relative dates and mixed events to normal review.
function chronology(q: string, sources: Source[]): Fact | undefined {
  const names = subjects(q);
  const gap = /\b(?:years? (?:separate|between|apart)|difference in years)\b/i.test(q);
  if (uncertain.test(q.replace(/\?$/, "")) || names.length !== 2 || !(gap || /^which\b.*\b(?:earlier|later)\b/i.test(q))) return;
  const requested = events.filter(event => event.test(q));
  if (requested.length !== 1) return;
  const event = requested[0];
  const facts = names.map((name, i) => sources.flatMap(({ passage }, index) => {
    const mentioned = mentions(passage, name);
    if (!mentioned) return [];
    const both = mentions(passage, names[1 - i]);
    const lines = passage.replace(/\b(Dr|Prof|Mr|Ms|Mrs)\./g, "$1").split(/(?<=[.!?])\s+|\n/);
    const previousNoun = passage.slice(0, mentioned.index).match(/\b([a-z]+) +$/i)?.[1];
    return lines.flatMap((line, position) => {
      if (!event.test(line) || mentions(line, names[1 - i])) return [];
      const explicit = mentions(line, name);
      if (!explicit) {
        // Resolve "the <noun>" only when the same noun introduces this name.
        const noun = line.match(/^the ([a-z]+) was /i)?.[1];
        if (both || !noun || noun.toLowerCase() !== previousNoun?.toLowerCase() ||
            !lines.slice(0, position).some(prior => mentions(prior, name))) return [];
      }
      const tail = explicit ? line.slice(explicit.index + explicit[0].length).trim() : line.replace(/^the [a-z]+ /i, "");
      if (!event.test(tail) || !event.test(tail.replace(/^was /i, "").split(/\s/)[0]) ||
          /\b(?:and|but|or|until|since|before|after|by then)\b/i.test(line)) return [];
      const years = line.match(/\b[12]\d{3}\b/g);
      if (!years || years.length !== 1 || uncertain.test(line) ||
          !/\bin [12]\d{3}[.!]?$/i.test(line.trim())) return [];
      return [{ year: Number(years[0]), label: index + 1, name: mentions(q, name)![0] }];
    });
  }));
  if (facts.some(rows => rows.length !== 1)) return;
  const [a,b] = facts.map(rows => rows[0]);
  const difference = Math.abs(a.year - b.year);
  const winner = (a.year < b.year) === /\bearlier\b/i.test(q) ? a : b;
  const answer = gap ? difference + (difference === 1 ? " year" : " years") :
    difference ? winner.name : "Same year";
  return { answer: answer + " (" + [a,b].map(f => f.name + " " + f.year).join(", ") + ")",
    labels: [...new Set([a.label,b.label])] };
}

export function directFact(question: string, sources: Source[], followUp: boolean): Fact | undefined {
  const q = question.trim().toLowerCase();
  if (followUp) {
    if (sources.length !== 1) return;
    const object = q.match(/^which ([a-z]+) is (?:it|that|this) (?:on|in|at)\??$/)?.[1];
    if (!object) return;
    const lines = sources[0].passage.split(/(?<=[.!?])\s+|\n/).filter(line => line.toLowerCase().split(/\W+/).includes(object));
    if (lines.length !== 1 || uncertain.test(lines[0]) || /\b(?:or|but|formerly)\b/i.test(lines[0])) return;
    const hits = [...lines[0].matchAll(/\b(?:on|in|at) (?:the )?((?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)) ([a-z]+))\b/gi)]
      .filter(hit => hit[2].toLowerCase() === object);
    if (hits.length === 1) return { answer: hits[0][1], labels: [1] };
    return;
  }
  const years = chronology(question.trim(), sources);
  if (years) return years;
  const hits = sources.flatMap(({ passage }, i) => {
    const answer = duration(q, passage) ?? total(q, passage);
    return answer ? [{ answer, labels: [i + 1] }] : [];
  });
  return hits.length === 1 ? hits[0] : undefined;
}
