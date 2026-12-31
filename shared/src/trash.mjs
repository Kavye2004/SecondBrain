const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
export function trashCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c))return false;
 const only=(...keys)=>Object.keys(c).every(k=>keys.includes(k));
 if(c.op==="list")return only("op","offset","q")&&Number.isSafeInteger(c.offset)&&c.offset>=0&&c.offset<=2147483600&&
   typeof c.q==="string"&&c.q.length<=120&&!/\p{Cc}/u.test(c.q);
 if(!uuid(c.id))return false;
 if(c.op==="move")return only("op","id");
 return (c.op==="restore"||c.op==="purge")&&only("op","id","ticket")&&uuid(c.ticket);
}
