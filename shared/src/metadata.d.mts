export type Metadata={id:string;version:number;summary:string|null;tags:string[];manualSummary:boolean;manualTags:boolean;suggestedSummary:string|null;suggestedTags:string[]|null};
export type Edit={op:"edit";id:string;version:number;summary?:string|null;tags?:string[]|null};
export type Command=Edit|{op:"read";id:string};
export function metadataCommand(c:unknown):c is Command;
export function parseTags(input:string):string[];
