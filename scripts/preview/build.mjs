// Build this offline fixture after the production frontend. Never import it from the app.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const target=process.argv[2];
if(!target) throw Error("Provide output.html");
// Chunk names change on every build. Preserve the actual cascade of the Library route.
const manifest=readFileSync('frontend/.next/server/app/(workspace)/library/page_client-reference-manifest.js','utf8');
const json=manifest.match(/\]\s*=\s*(\{.*\})\s*;?\s*$/s)?.[1];
if(!json)throw Error('Missing Library client manifest. Build the frontend first.');
const styles=Object.entries(JSON.parse(json).entryCSSFiles).find(([entry])=>entry.endsWith('/frontend/app/layout'))?.[1];
if(!styles?.length||styles.some(f=>!/^static\/chunks\/[\w.-]+\.css$/.test(f.path)))throw Error('Unexpected Next style manifest.');
const css=styles.map(f=>readFileSync('frontend/.next/'+f.path,'utf8')).join('\n');
if(!css.includes('.rowDots'))throw Error("Rebuild the frontend first");
const result=await build({entryPoints:['scripts/preview/demo.jsx'],bundle:true,jsx:'automatic',write:false,minify:true,
 define:{__SAMPLE__:JSON.stringify(readFileSync('frontend/public/share/brain-192.png').toString("base64")),'process.env.NODE_ENV':'"production"'},plugins:[{name:'fixture',setup(api){
  api.onResolve({filter:/^next\/(link|dynamic)$/},args=>({path:args.path,namespace:'fixture'}));
  api.onLoad({filter:/.*/,namespace:'fixture'},args=>({resolveDir:process.cwd(),contents:'export { '+(args.path==='next/link'?'Link':'dynamic')+' as default } from "./scripts/preview/adapter.jsx"'}));
  api.onResolve({filter:/^(next\/navigation|\.\/(edit-profile|upload-file))$/},()=>({path:resolve('scripts/preview/adapter.jsx')}));
  api.onLoad({filter:/panes\.tsx$/},args=>({loader:'tsx',contents:readFileSync(args.path,'utf8').replaceAll('sb:panes:v1','demo:panes:v1')}));
  api.onLoad({filter:/(theme|tab-state)\.ts$/},args=>({loader:'ts',contents:readFileSync(args.path,'utf8').replaceAll("sb:workspace:v1","demo:workspace").replaceAll("secondbrain:theme:v1","demo:theme")}));
 }}]});
const js=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
writeFileSync(target,`<!doctype html><html lang="en" data-theme="light"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'"><title>SecondBrain · Offline demo</title>
<style>${css}
:root{--bottom:30px}.workspace .rail{bottom:30px}.demoFlag{position:fixed;bottom:0;left:0;right:0;background:var(--tint);color:var(--soft);height:30px;text-align:center;padding:5px;font-size:12px;z-index:8}.demoFlag button{margin-left:10px;font-weight:650;text-decoration:underline}</style>
<body><div id="root"></div><script>try{document.documentElement.dataset.theme=localStorage.getItem('demo:theme')==='dark'?'dark':'light'}catch{}</script><script>${js}</script></body></html>`);
