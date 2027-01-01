// The installed worker normally consumes navigation POSTs on-device.
// If it is absent, never create a Library item or redirect with the submitted data.
export function POST(){
 return new Response(null,{status:303,headers:{Location:"/share#unavailable","Cache-Control":"no-store"}});
}
