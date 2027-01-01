import {clipAccount} from "../session";
import {Receiver} from "./receiver";
export const metadata={title:"Review clip · SecondBrain",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Page(){
 const account=await clipAccount();
 return <Receiver account={account}/>;
}
