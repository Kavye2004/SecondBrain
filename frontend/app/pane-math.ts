export type Pane="rail"|"links"|"map";
export type Sizes=Partial<Record<Pane,number>>;
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(v)));
export function parseSizes(raw:string):Sizes {
  const sizes:Sizes={};
  try {
    const saved=JSON.parse(raw);
    for(const key of ["rail","links","map"] as const){
      const n=saved?.[key];
      if(Number.isInteger(n)&&n>=150&&n<=750)sizes[key]=n;
    }
  } catch { /* Fall back to the automatic layout. */ }
  return sizes;
}
export function columns(width:number,collapsed:boolean,prefs:Sizes,viewport=width,showLinks=true) {
  const nav=viewport>960,desktop=showLinks&&viewport>=1120;
  const min={rail:nav?(collapsed?68:264):0,links:desktop?228:0};
  const room=width-380;
  const railLimit=Math.min(490,width-630);
  const rail=nav?collapsed?68:clamp(prefs.rail??clamp(width*.23,300,368),264,Math.min(railLimit,room-min.links)):0;
  const links=desktop?clamp(prefs.links??Math.min(352,width*.205),228,Math.min(500,room-rail)):0;
  const reader=width-rail-links;
  const spare=Math.max(0,reader-380);
  return {rail,links,reader,min,
    max:{rail:nav&&!collapsed?Math.min(railLimit,rail+spare):rail,links:desktop?Math.min(500,links+spare):0}};
}
