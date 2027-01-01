import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("reply_style_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"get"}})
    .abortSignal(AbortSignal.timeout(12000));
 if(error||data?.revision!==0||!data.style||Object.keys(data.style).length)throw Error();
 console.log("PASS · Reply style connected. Read-only test. No item or storage changes.");
}catch{
 console.error("Check 0029 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
