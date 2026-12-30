import type {Passage} from "./study.mjs";
export type Lookup={mode:"doi"|"title";value:string};
export type Publication={doi:string;title:string;authors:string;year:number|null;journal:string;publisher:string;notice:boolean};
export type Cue={text:string;start:number};
export function doiOf(value:unknown):string|null;
export function lookupInput(mode:unknown,value:unknown):Lookup|null;
export function titleMatch(a:string,b:string):boolean;
export function citation(row:Publication):string;
export function locate(text:string,cues:Cue[],query?:string):{hits:Passage[];more:boolean};
