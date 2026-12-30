export type Selection={files:string[];chats:string[]};
export type Collection=Selection&{id:string;name:string;archived:boolean};
export type Board={receipt?:string;duplicate?:boolean;changed:string|null;groups:Collection[];chats:{id:string;title:string;date:string}[]};
export type Drop={entry:string;kind:keyof Selection}&({op:"drop";id:string}|{op:"drop-new";name:string}|{op:"undo-drop";id:string;receipt:string});
export type Command=Drop|{op:"list"}|({op:"create";name:string}&Selection)|{op:"rename";id:string;name:string}|
 {op:"archive"|"restore";id:string}|({op:"add"|"remove";id:string}&Selection);
export function collectionCommand(cmd:unknown):cmd is Command;
