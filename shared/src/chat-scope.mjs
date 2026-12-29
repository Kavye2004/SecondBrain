// The saved IDs are a selection snapshot. The server still authorizes them on every turn.
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/;
export const sourceLimit=5;
export function validSelection(value){
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==2)return false;
  const {ids,mode}=value;
  return (mode==="ask"||mode==="compare")&&Array.isArray(ids)&&
    ids.length>=(mode==="compare"?2:1)&&ids.length<=sourceLimit&&new Set(ids).size===ids.length&&
    ids.every(id=>typeof id==="string"&&uuid.test(id));
}
export function sameSelection(a,b){
  return validSelection(a)&&validSelection(b)&&a.mode===b.mode&&
    a.ids.length===b.ids.length&&a.ids.every((id,i)=>id===b.ids[i]);
}
export function allowedCitations(selection,ids){
  return validSelection(selection)&&ids.length>0&&ids.every(id=>selection.ids.includes(id))&&
    (selection.mode!=="compare"||selection.ids.every(id=>ids.includes(id)));
}
