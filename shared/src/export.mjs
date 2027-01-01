export function exportCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c)||typeof c.trash!=="boolean")return false;
 const only=(...keys)=>Object.keys(c).every(k=>keys.includes(k));
 if(c.op==="index")return only("op","trash");
 if(typeof c.id!=="string"||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(c.id))return false;
 if(c.op==="chat")return only("op","id","trash");
 if(typeof c.bin!=="boolean"||c.bin&&!c.trash)return false;
 return c.op==="file"?only("op","id","bin","trash"):
 c.op==="item"&&typeof c.vectors==="boolean"&&only("op","id","bin","trash","vectors");
}
