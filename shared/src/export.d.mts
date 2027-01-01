export type Command={trash:boolean}&({op:"index"}|{op:"chat";id:string}|{op:"file";id:string;bin:boolean}|{op:"item";id:string;bin:boolean;vectors:boolean});
export function exportCommand(c:unknown):c is Command;
