import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("item_metadata_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"read",id:crypto.randomUUID()}})
   .abortSignal(AbortSignal.timeout(12000));
 if(error||data!==null)throw Error();
 console.log("PASS · Metadata RPC connected. Unknown item returned no data. No writes.");
}catch{
 console.error("Check migration 0022, Supabase connectivity and REST schema refresh. Keep credentials private.");
 process.exitCode=1;
}
