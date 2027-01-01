export type BehaviourDetail = "brief" | "deep";
export type BehaviourFormat = "paragraphs" | "bullets";

export type AnswerMode = "auto" | "direct" | "teach";

export interface BehaviourSettings {
  mode?: AnswerMode;
  detail?: BehaviourDetail;
  format?: BehaviourFormat;
}

export type BehaviourErrorCode =
  | "UNKNOWN_COMMAND"
  | "MISSING_PARAMETER"
  | "INVALID_PARAMETER"
  | "CONFLICTING_COMMANDS"
  | "INVALID_PROFILE"
  | "EMPTY_MESSAGE";

export type BehaviourResolution =
  | { ok: true; message: string; settings: BehaviourSettings }
  | { ok: false; error: { code: BehaviourErrorCode; message: string } };
