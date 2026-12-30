export type Pane="rail"|"files"|"links"|"map";
export type Sizes=Partial<Record<Pane,number>>;
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(v)));
export function parseSizes(raw:string):Sizes {
  const sizes:Sizes={};
  try {
    const saved=JSON.parse(raw);
    for(const key of ["rail","files","links","map"] as const){
      const n=saved?.[key];
      if(Number.isInteger(n)&&n>=150&&n<=750)sizes[key]=n;
    }
  } catch { /* Fall back to the automatic layout. */ }
  return sizes;
}
export function columns(width:number,collapsed:boolean,prefs:Sizes,viewport=width,showLinks=true) {
  const nav=viewport>960,desktop=showLinks&&viewport>=1120,split=viewport>760;
  const min={rail:nav?(collapsed?68:187):0,files:split?260:0,links:desktop?228:0};
  const room=width-(split?346:0);
  const rail=nav?collapsed?68:clamp(prefs.rail??width*.151,187,Math.min(326,room-min.files-min.links)):0;
  const files=split?clamp(prefs.files??Math.min(368,width*.224),260,Math.min(570,room-rail-min.links)):0;
  const links=desktop?clamp(prefs.links??Math.min(352,width*.193),228,Math.min(500,room-rail-files)):0;
  const reader=width-rail-files-links;
  const spare=Math.max(0,reader-346);
  return {rail,files,links,reader,min,
    max:{rail:nav&&!collapsed?Math.min(326,rail+spare):rail,
      files:split?Math.min(570,files+spare):0,links:desktop?Math.min(500,links+spare):0}};
}
