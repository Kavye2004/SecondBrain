import { useRef, useState } from "react";
import { acceptedFiles, inspectFile, megabyte } from "./file-types";

export function UploadFile({ onSaved, setUploading }: {
  onSaved: () => void;
  setUploading: (active: boolean) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File>();
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = progress !== undefined;

  function choose(files?: FileList | null) {
    if (busy) return;
    setNotice("");
    const selected = files?.[0];
    const problem = files && files.length > 1 ? "Choose one file at a time."
      : selected && inspectFile(selected).error;
    setError(problem || "");
    setTitle("");
    setFile(problem ? undefined : selected);
  }

  function upload() {
    if (!file || busy) return;
    const body = new FormData();
    body.append("file", file);
    if (title.trim()) body.append("title", title.trim());
    const request = new XMLHttpRequest();
    request.open("POST", "/upload");
    request.timeout = 90000;
    request.responseType = "json";
    request.upload.onprogress = event => {
      if (event.lengthComputable) setProgress(Math.floor(100 * event.loaded / event.total));
    };
    request.onloadend = () => {
      setProgress(undefined);
      setUploading(false);
      if (request.status !== 201) {
        setError(request.response?.error || "Upload unconfirmed. Refresh before retrying.");
        return;
      }
      setFile(undefined);
      setTitle("");
      setNotice(request.response?.labelled === false ? "File saved. Retry the title using Rename item." : request.response?.queued ? "File saved. Check its status below." :
        "File saved. Processing could not be confirmed.");
      onSaved();
    };
    setError("");
    setProgress(0);
    setUploading(true);
    request.send(body);
  }

  return <div onDragOver={event => {
    event.preventDefault();
    if (!busy) setDragging(true);
  }} onDragLeave={event => {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false);
  }} onDrop={event => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files);
  }}>
    <input hidden type="file" ref={picker} accept={acceptedFiles} disabled={busy}
      onChange={event => {
        choose(event.target.files);
        event.target.value = "";
      }} />
    <button type="button" className="dropzone" data-over={dragging} disabled={busy}
      onClick={() => picker.current?.click()}>
      <span aria-hidden="true">↑</span>
      <strong>{file ? file.name : "Choose a file or drop it here"}</strong>
      <small>{file ? (file.size < megabyte ? Math.ceil(file.size / 1024) + " KB" :
        (file.size / megabyte).toFixed(2) + " MB") : "PDF, PNG or JPEG up to 6 MB · WAV or M4A up to 1 MB, 30 seconds"}</small>
    </button>
    {file && <input className="nameField" aria-label="File title" placeholder="File title (optional)"
      readOnly={busy} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} />}
    {file?.name.toLowerCase().endsWith(".wav") && <p>WAV requires 16 kHz mono, 16-bit PCM.</p>}
    {file && !busy && <button type="button" className="removeFile" onClick={() => choose()}>Remove file</button>}
    {busy && <progress aria-label="Upload progress" max={100} value={progress} />}
    <div className="savebar">
      <span role="status" className={error ? "error" : "notice"}>
        {busy ? (progress === 100 ? "Saving file…" : "Uploading " + progress + "%") : error || notice}
      </span>
      <button type="button" className="primary" disabled={!file || busy} onClick={upload}>
        {busy ? "Uploading…" : "Upload file"}
      </button>
    </div>
  </div>;
}
