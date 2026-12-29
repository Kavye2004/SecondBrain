import {useSyncExternalStore,lazy} from 'react';
const listen=fn=>{addEventListener('hashchange',fn);return ()=>removeEventListener('hashchange',fn)};
export function usePathname(){return useSyncExternalStore(listen,()=>location.hash.slice(1)||'/login')}
const router={push(path){location.hash=path},replace(path){location.replace('#'+path)},refresh(){}};
export const useRouter=()=>router;
export function Link({href,prefetch,onClick,...props}){
 return <a {...props} href={'#'+href} onClick={e=>{onClick?.(e);document.querySelector('dialog[open]')?.close()}}/>;
}
export const dynamic=load=>lazy(async()=>({default:await load()}));
export async function deleteItem(id){return window.demoRemove(id)}
export async function saveProfile(){return {error:"The preview uses a sample profile."}}
export function UploadFile(){return <p>This offline preview uses sample uploads. Real uploads are available in the installed app.</p>}
