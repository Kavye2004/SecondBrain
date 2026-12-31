import type {TrashCommand,Ticket,TrashPage,Restored} from "@second-brain/shared/src/trash.mjs";
const messages:Record<string,string>={
  MISSING:"Item unavailable. Refresh your Library.",
  STALE:"This copy changed. Refresh Trash before trying again.",
  PROCESSING:"This item is still processing. Wait for it to finish and refresh.",
  SETUP:"Check Supabase migration 0026. No permanent deletion was attempted.",
  CONFLICT:"The original ID is already in use. Your copy stays in Trash.",
  STORAGE:"Storage did not confirm deletion. Refresh and retry from Trash.",
  BLOCKED:"Could not verify the original file path. Permanent deletion stopped.",
  DEPENDENCIES:"A new database relationship needs review. This item remains in the Library."
};
export async function trash<C extends TrashCommand>(scope:string,cmd:C):Promise<
 C extends {op:"list"}?TrashPage:C extends {op:"move"}?Ticket:C extends {op:"restore"}?Restored:{id:string}
>{
 const res=await fetch("/trash-data",{method:"POST",cache:"no-store",redirect:"error",
   signal:AbortSignal.timeout(43000),headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd)});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data)throw Error(res.status===401?"Account changed. Reload your workspace.":
   messages[data?.error?.code]??"Could not confirm. Refresh Trash and your Library before retrying.");
 if(cmd.op==="list"?(!Array.isArray(data.rows)||!Number.isInteger(data.total)):
   (data.id!==cmd.id||(cmd.op==="move"&&typeof data.ticket!=="string")))throw Error("Refresh Trash to check the result.");
 return data;
}
export function trashProblem(e:unknown){
 return e instanceof Error&&e.name==="Error"?e.message:"Connection interrupted. Refresh Trash to check the result.";
}
