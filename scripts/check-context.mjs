import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
 const {supabase}=await import("../backend/src/db/supabase.ts");
 const {data,error}=await supabase.rpc("chat_context_v1",{p_owner:crypto.randomUUID(),p_cmd:{op:"preview",target:null,sources:[]}})
   .abortSignal(AbortSignal.timeout(12000));
 if(error||!data||data.target!==null||data.sources.length||!data.stamp||data.mentions!==true)throw Error();
 console.log("PASS · Chat context connected. No writes.");
}catch{
 console.error("Check 0024 and 0025 preflight, Supabase connectivity and REST schema refresh. Keep keys private.");
 process.exitCode=1;
}
