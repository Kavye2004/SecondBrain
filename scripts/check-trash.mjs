import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("library_trash_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"list",offset:0,q:""}})
    .abortSignal(AbortSignal.timeout(12000));
 if(error||data?.total!==0||!Array.isArray(data.rows)||data.rows.length)throw Error();
 console.log("PASS · Trash connected. Read-only test. No item or storage changes.");
}catch{
 console.error("Check 0026 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
