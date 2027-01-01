import {inspectFile} from "../file-types";
export type Draft={title:string;text:string;url:string;file:File|null};
export const blank:Draft={title:"",text:"",url:"",file:null};
export const issues:Record<string,string>={
 large:"This share is too large. Choose a smaller file or a shorter selection.",
 empty:"No content arrived. Paste the text or choose a file below.",
 multiple:"Share one file at a time. No files were saved.",
 busy:"Close the other reviews and try again in a minute.",
 unsupported:"We couldn’t read this share. Paste the text or choose a supported file.",
 unavailable:"The share receiver wasn’t ready. Nothing was saved. Try sharing again or use this form.",
 expired:"The shared draft expired or was already opened. Share it again or use this form."
};
export function goodLink(value:string){
 try{
   if(value.length>8192||!/^https?:\/\//i.test(value)||/\s/.test(value))return false;
   const url=new URL(value);
   return !url.username&&!url.password&&!!url.hostname;
 }catch{return false}
}
export function interpret(input:Draft):Draft{
 let {file}=input;
 let text=input.text.trim(),url=input.url.trim();
 const title=input.title.replace(/\p{Cc}/gu," ").trim().slice(0,120);
 if(file&&!file.name.includes(".")){
  const suffix:Record<string,string>={"image/jpeg":"jpg","image/png":"png","application/pdf":"pdf","audio/wav":"wav",
   "audio/x-wav":"wav","audio/mp4":"m4a","audio/x-m4a":"m4a","video/mp4":"mp4","video/quicktime":"mov"};
  if(suffix[file.type])file=new File([file],(file.name||"shared")+"."+suffix[file.type],{type:file.type});
 }
 // Android senders often place links in text. Only split a whole URL or a separate last line.
 const last=text.split(/\r?\n/).at(-1)?.trim()||"";
 if(goodLink(last)&&(!url||url===last)){
  url=last;
  text=text.slice(0,text.length-last.length).trim();
 }
 if(!text&&!url&&!file)return {...blank,text:input.title.trim()};
 return {title,text,url,file};
}
export function problem(draft:Draft){
 const {title,text,url,file}=draft;
 if(title.length>120||/\p{Cc}/u.test(title))return "Use a single-line title of up to 120 characters.";
 if(file)return inspectFile(file).error||"";
 if(url.trim()&&!goodLink(url.trim()))return "Use an HTTP or HTTPS link without embedded credentials.";
 if(text.length>100000)return "Use at most 100,000 characters.";
 if(text.trim()&&!url.trim()&&/^(?:https?:\/\/|javascript:|data:|file:|ftp:\/\/)\S*$/i.test(text.trim())&&!goodLink(text.trim()))
  return "Check the address. Private credentials and unsupported links cannot be saved as articles.";
 return "";
}
export function asItem(draft:Draft){
 const text=draft.text.trim(),url=draft.url.trim(),title=draft.title.trim();
 if(draft.file)return {kind:"file" as const,file:draft.file,title};
 if(!text||text===url||(!url&&goodLink(text)))return {kind:"article" as const,value:url||text,title};
 return {kind:"text" as const,value:text+(url?"\n\nSource · "+url:""),title};
}

export function canSave(draft:Draft){
 return !!(draft.file||draft.text.trim()||draft.url.trim())&&!problem(draft);
}
