import { apiSession, workspaceKey } from "../session";
import { validId } from "../routes";

// Read-only POST keeps literal filters out of access logs and browser history.
export async function POST(request:Request) {
  const auth = await apiSession();
  if (!auth || request.headers.get("x-workspace") !== workspaceKey(auth.token))
    return new Response(null,{status:401});
  const input = await request.json().catch(()=>null);
  const read = typeof input?.id === "string" && validId(input.id);
  if (!read && (typeof input?.query !== "string" || !input.query.trim() || input.query.length>1000))
    return new Response(null,{status:400});
  try {
    const res = await fetch(auth.api + (read ? "/items/"+input.id+"/content" : "/items/matches"),{
      method:read?"GET":"POST", redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12500),
      headers:{Authorization:"Bearer "+auth.token,...(!read ? {"Content-Type":"application/json"}:{})},
      body:read ? undefined : JSON.stringify({query:input.query}),
    });
    if (!res.ok) return new Response(null,{status:res.status});
    const data=await res.json();
    return Response.json(read?{text:data.extracted_text??"",summary:data.summary,summaryManual:data.summary_manual===true,cues:data.video_cues??[]}:data,
      {headers:{"Cache-Control":"private, no-store"}});
  } catch {return new Response(null,{status:503});}
}
