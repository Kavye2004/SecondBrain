export type ProjectScope={id:string;nested:boolean};
export type ProjectAnswer=ProjectScope&{name:string;count:number};
export type ProjectNode={id:string;name:string;parent:string|null;trashed:boolean};
export type ProjectBoard={changed:string|null;nodes:ProjectNode[];files:Record<string,string>;chats:{id:string;parent:string|null;title:string;date:string}[]};
export type Command={op:"list"}|{op:"create";name:string;parent:string|null}|{op:"rename";id:string;name:string}|
 {op:"move";id:string;parent:string|null}|{op:"trash";id:string}|{op:"restore";id:string;parent:string|null;name:string}|
 {op:"files"|"chats";ids:string[];parent:string|null}|({op:"search";query:string}&ProjectScope);
export function projectCommand(c:unknown):c is Command;
export function validProject(p:unknown):p is ProjectScope;
type Node=ProjectNode&{owner:string};
export function projectTree(rows:Node[],owner:string):{
 order:(Node&{depth:number})[];path:(id:string|null)=>Node[];scope:(id:string,nested?:boolean)=>string[];
};
