export type Ticket={id:string;ticket:string};
export type TrashRow=Ticket & {title:string;source_type:string;moved_at:string;bytes:number|null;purging:boolean;project:string|null;links:number};
export type TrashPage={rows:TrashRow[];total:number};
export type Restored={id:string;unfiled:boolean;lost:number};
export type TrashCommand={op:"list";offset:number;q:string}|{op:"move";id:string}|({op:"restore"|"purge"}&Ticket);
export function trashCommand(c:unknown):c is TrashCommand;
