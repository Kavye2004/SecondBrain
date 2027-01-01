import {clipAccount} from "../session";
import {ShareReceiver} from "./receiver";
export const metadata={title:"Share to Library · SecondBrain",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Page(){
 const account=await clipAccount();
 return <ShareReceiver key={account?.scope??"guest"} account={account}/>;
}
