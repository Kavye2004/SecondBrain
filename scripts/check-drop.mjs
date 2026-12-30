import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("collection_drop_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"list"}})
   .abortSignal(AbortSignal.timeout(12000));
 if(error||!data||data.changed!==null||data.groups.length||data.chats.length)throw Error();
 console.log("PASS · Collection drop RPC connected. Empty owner confirmed. No writes.");
}catch{
 console.error("Check 0023 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
