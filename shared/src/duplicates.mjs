const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
export function duplicateCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c))return false;
 const only=(...keys)=>Object.keys(c).every(k=>keys.includes(k));
 if(c.op==="list")return only("op","filter","offset")&&["all","exact","similar","kept"].includes(c.filter)&&
   Number.isSafeInteger(c.offset)&&c.offset>=0&&c.offset<=2147483647;
 if(!uuid(c.a)||!uuid(c.b)||c.a>=c.b||typeof c.stamp!=="string"||!/^[0-9a-f]{32}$/.test(c.stamp))return false;
 return c.op==="move"?only("op","a","b","stamp","id")&&(c.id===c.a||c.id===c.b):
   (c.op==="keep"||c.op==="reopen")&&only("op","a","b","stamp");
}
