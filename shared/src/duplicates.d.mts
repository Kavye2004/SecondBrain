export type View="all"|"exact"|"similar"|"kept";
export type Card={id:string;title:string;type:string;date:string;project:string|null;tags:string[];size:number|null;length:number;excerpt:string;summary:string|null;manual:boolean;links:number};
export type Pair={cards:[Card,Card];same:boolean;kept:boolean;score:number;stamp:string};
export type Review={stats:{pending:number;exact:number;similar:number;kept:number;limited:boolean;indexed:number};pair:Pair|null};
type Selection={a:string;b:string;stamp:string};
export type Command={op:"list";filter:View;offset:number}|(Selection&({op:"keep"|"reopen"}|{op:"move";id:string}));
export function duplicateCommand(c:unknown):c is Command;
