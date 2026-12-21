export type Suggestion = {a:string; b:string; score:number; same:boolean};
export type Relations = {indexed:number; limited:boolean; links:Suggestion[]};
export function parseRelations(data:unknown): Relations;
