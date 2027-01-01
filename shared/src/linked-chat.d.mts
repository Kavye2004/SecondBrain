import type {Selection} from "./chat-scope.mjs";
export type Sample={id:string;n:number;q:string;a:string};
export type Thread={id:string;title:string;custom:string|null;count:number;samples:Sample[]};
export type Linked={id:string;title:string;count:number;turns:{id:string;n:number}[]};
export type Preview={stamp:string;target:Thread|null;sources:Thread[];project:string|null;projectName:string|null};
export type LinkCommand=
 |{op:"preview";target:string|null;sources?:string[];add?:string}
 |{op:"suggest";target:string|null;sources:string[]}
 |{op:"apply";target:string;sources:string[];stamp:string;title?:string}
 |{op:"send";style?:import("./types/behaviour.js").BehaviourSettings;once?:number;project:string|null;target:string|null;sources:string[];question:string;selection?:Selection;title?:string};
export function validIds(x:unknown):x is string[];
export function validLink(x:unknown):x is LinkCommand;
export function topicTitle(p:Preview):string;
export function contextFor(p:Preview,question:string):{background:string;query:string;linked:Linked[]};
