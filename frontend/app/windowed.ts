// A bounded page of rows. The full collection stays available to filtering and sorting.
export const FILE_ROWS=20, CARD_ROWS=48, QUICK_ROWS=40;
export function range(total:number,requested:number,size:number){
 const pages=Math.max(1,Math.ceil(total/size));
 const page=Math.max(0,Math.min(pages-1,requested));
 const start=page*size;
 const end=Math.min(start+size,total);
 return {start,end,page,pages,total};
}
export function moveChoice(key:string,active:number,count:number){
 if(!count)return -1;
 switch(key){
  case "ArrowDown":return (active+1)%count;
  case "ArrowUp":return (active+count-1)%count;
  case "PageDown":return Math.min(count-1,active+QUICK_ROWS);
  case "PageUp":return Math.max(0,active-QUICK_ROWS);
  case "Home":return 0;
  case "End":return count-1;
  default:return active;
 }
}
