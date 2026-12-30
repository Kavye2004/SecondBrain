// Read-only connectivity check. A random UUID avoids selecting a real user's records.
import {loadRootEnv} from "../backend/src/config/load-env.ts";
loadRootEnv();
try{
  const {supabase}=await import("../backend/src/db/supabase.ts");
  const owner=crypto.randomUUID();
  const {data,error}=await supabase.rpc("project_board_v1",{p_owner:owner,p_cmd:{op:"list"}})
    .abortSignal(AbortSignal.timeout(12000));
  if(error||!data||data.nodes.length||Object.keys(data.files).length||data.chats.length)throw Error();
  const result=await supabase.rpc("project_rank_v1",{p_owner:owner,p_id:crypto.randomUUID(),p_nested:true,
    p_query:JSON.stringify([1,...Array(767).fill(0)])}).abortSignal(AbortSignal.timeout(12000));
  if(result.error||result.data!==null)throw Error();
  console.log("PASS · Supabase project listing and empty scope checks passed. No writes.");
}catch{
  console.error("Could not confirm Projects. Check 0020 preflight, Supabase connection and API schema cache. Keep credentials private.");
  process.exitCode=1;
}
