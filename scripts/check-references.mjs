// Explicit opt-in diagnostic. The only lookup is this fixed, public sample DOI.
import {publications} from "../backend/src/services/publications.ts";
const value="10.1126/science.1152408";
console.log("Checking sample DOI "+value+" with Crossref.");
try {
  const [record]=await publications({mode:"doi",value});
  if(!record||record.doi!==value||record.year!==2008||!/retrieval for learning/i.test(record.title))throw Error();
  console.log("PASS · Crossref returned the expected publication metadata.",record.title,record.year);
}catch{
  console.error("Could not confirm the sample record. Check network access or retry later. Local reference tools still work.");
  process.exitCode=1;
}
