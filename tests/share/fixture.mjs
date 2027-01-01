import {createServer} from "node:http";
const writes=[];
createServer(async(req,res)=>{
 const send=(d,code=200)=>{res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(d))};
 if(req.url==="/log")return send(writes);
 if(req.headers.authorization!=="Bearer sample")return send({},401);
 if(req.url==="/auth/v1/user")return send({email:"reader@example.org"});
 if(req.url==="/account/profile")return send({profile:null});
 let data=[];for await(const b of req)data.push(b);
 const body=Buffer.concat(data);
 if(req.url==="/items"&&JSON.parse(body.toString()).text==="simulate failure")return send({},503);
 if(req.url==="/items"||["/items/image","/items/pdf","/items/audio","/items/video"].includes(req.url)){
  writes.push(req.url==="/items"?JSON.parse(body.toString()):{route:req.url,bytes:body.length});
  return send({id:"11111111-1111-4111-8111-111111111111"},201)
 }
 if(req.url.endsWith("/title")){const result=JSON.parse(body.toString());writes.push(result);return send(result)}
 send({},404);
}).listen(4186,"127.0.0.1");
