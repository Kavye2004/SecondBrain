"use server";
import {apiSession,capture,workspaceKey,type CaptureResult} from "../session";

export async function saveClip(form:FormData,scope:string):Promise<CaptureResult>{
 const auth=await apiSession();
 if(!auth||workspaceKey(auth.token)!==scope)return {error:"Account changed. Open a fresh clip before saving."};
 return capture(form);
}
