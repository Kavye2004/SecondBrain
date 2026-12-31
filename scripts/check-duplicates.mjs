import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("duplicate_review_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"list",offset:0,filter:"all"}})
    .abortSignal(AbortSignal.timeout(12000));
 if(error||data?.stats?.pending!==0||data?.pair!==null)throw Error();
 console.log("PASS · Duplicate review connected. Read-only test. No item or storage changes.");
}catch{
 console.error("Check 0027 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
