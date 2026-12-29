export type Selection={mode:"ask"|"compare";ids:string[]};
export const sourceLimit:5;
export function validSelection(value:unknown):value is Selection;
export function sameSelection(a:unknown,b:unknown):boolean;
export function allowedCitations(selection:Selection,ids:string[]):boolean;
