import type {Command} from "./export.mjs";
export type Options={originals:boolean;vectors:boolean;trash:boolean};
export type Index={schema:string;items:{id:string;bin:boolean;bytes:number|null;original:boolean;status:string}[];chats:{id:string}[];collections:unknown[];projects:unknown[]};
export type Volume={file:Blob;name:string;part:number;last:boolean;skipped:number};
export function volumes(index:Index,options:Options,request:(cmd:Command)=>Promise<unknown>,progress:(done:number,total:number)=>void,limit?:number):AsyncGenerator<Volume,void,void>;
