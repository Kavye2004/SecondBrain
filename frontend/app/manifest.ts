import type { MetadataRoute } from "next";

// The receiver handles only incoming shares. It never caches workspace pages.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SecondBrain",
    short_name: "SecondBrain",
    description: "An AI-powered personal knowledge management system.",
    id:"/",
    scope:"/",
    shortcuts:[{name:"Share to Library",short_name:"Share",url:"/share"}],
    share_target:{
      action:"/share/incoming",method:"POST",enctype:"multipart/form-data",
      params:{title:"title",text:"text",url:"url",files:[{
        name:"file",accept:["image/jpeg","image/png","application/pdf","audio/wav","audio/x-wav","audio/mp4","audio/x-m4a","video/mp4","video/quicktime"]
      }]}
    },
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#3a5bda",
    icons: [
      {src:"/share/brain-192.png",sizes:"192x192",type:"image/png"},
      {src:"/share/brain-512.png",sizes:"512x512",type:"image/png"},
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
