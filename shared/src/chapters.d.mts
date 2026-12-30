import type {Source,Passage} from "./study.mjs";
type Section={index:number;title:string;part:number};
export type Chapter=Section&{total:number;printed:boolean;outline:Section[];notes:Passage[]};
export type Point={point:string;source:number};
export type DeepLesson={steps:Point[];question:string;answer:Point};
export function chapterPage(source:Source,index?:number):Chapter|null;
export function locationOf(row:Passage):string;
export function chapterText(title:string,page:Chapter,lesson?:DeepLesson):string;
