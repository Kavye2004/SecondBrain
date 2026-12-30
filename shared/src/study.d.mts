export type Source = {
  source_type: string;
  extracted_text: string | null;
  video_cues?: {start:number;end:number;text:string}[] | null;
};
export type Passage = {
  index:number;paragraph:number;start:number;end:number;text:string;lead:string;
  kind:"Passage"|"Example"|"Definition";cue?:number;seconds?:number;
};
export type Guide = {
  total:number;matched:number;page:number;pages:number;overview:Passage[];passages:Passage[];
};
export type Explanation = {concept:string;explanation:string;example:string;quote:string};
export function studyPassages(source:Source):Passage[];
export function studyGuide(rows:Passage[],page?:number,query?:string):Guide;
export function classify(text:string):Passage["kind"];
