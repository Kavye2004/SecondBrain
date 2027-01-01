import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("workspace_export_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"index",trash:false}})
    .abortSignal(AbortSignal.timeout(12000));
 if(error||data?.schema!=="secondbrain.workspace/1"||data.items.length||data.chats.length||data.projects.length||data.collections.length||data.profile!==null)throw Error();
 console.log("PASS · Workspace export connected. Read-only test. No item or storage changes.");
}catch{
 console.error("Check 0028 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
