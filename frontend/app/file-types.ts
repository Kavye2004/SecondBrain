export const megabyte = 1024 * 1024;

const formats = [
  { kind: "video", extensions: ["mp4"], types: ["video/mp4"] },
  { kind: "video", extensions: ["mov"], types: ["video/quicktime"] },
  { kind: "pdf", extensions: ["pdf"], types: ["application/pdf"] },
  { kind: "image", extensions: ["png"], types: ["image/png"] },
  { kind: "image", extensions: ["jpg", "jpeg"], types: ["image/jpeg", "image/jpg"] },
  { kind: "audio", extensions: ["wav"], types: ["audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"] },
  { kind: "audio", extensions: ["m4a"], types: ["audio/mp4", "audio/x-m4a", "audio/m4a"] },
];

export const acceptedFiles = formats.flatMap(format => format.extensions.map(ext => "." + ext)).join(",");

export function inspectFile(file: File) {
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase();
  const format = formats.find(entry => entry.extensions.includes(extension ?? ""));
  if (!format) return { error: "Choose a PDF, PNG, JPEG, WAV, M4A, MP4 or MOV file.", status: 415 };
  if (file.type && file.type !== "application/octet-stream" && !format.types.includes(file.type)) {
    return { error: "The file type and extension disagree. Check the original file.", status: 415 };
  }
  if (!file.size) return { error: "This file is empty.", status: 400 };
  const limit = format.kind === "audio" ? 1 : format.kind === "video" ? 16 : 6;
  if (file.size > limit * megabyte) {
    return { error: "Choose a file of " + limit + " MB or less.", status: 413 };
  }
  return { kind: format.kind, mime: format.types[0] };
}
