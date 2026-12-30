export type Selection={files:string[];chats:string[]};
export type Collection=Selection&{id:string;name:string;archived:boolean};
export type Board={changed:string|null;groups:Collection[];chats:{id:string;title:string;date:string}[]};
export type Command={op:"list"}|({op:"create";name:string}&Selection)|{op:"rename";id:string;name:string}|
 {op:"archive"|"restore";id:string}|({op:"add"|"remove";id:string}&Selection);
export function collectionCommand(cmd:unknown):cmd is Command;
