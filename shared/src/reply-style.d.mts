import type {BehaviourResolution,BehaviourSettings} from "./types/behaviour.js";
export type StyleRow={revision:number;style:BehaviourSettings};
export type StyleCommand={op:"get"}|({op:"save"}&StyleRow);
export function resolveBehaviour(input:string,profile?:Readonly<BehaviourSettings>):BehaviourResolution;
export function validStyle(style:unknown):style is BehaviourSettings;
export function styleCommand(c:unknown):c is StyleCommand;
export function answerPlan(question:string,mode?:BehaviourSettings["mode"]):{kind:"teach"|"direct"|"standard";why:string};
export function presentAnswer(answer:string,settings:BehaviourSettings):string;
