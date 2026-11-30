export function searchEnabled(): boolean;
export function embedText(text: string, purpose: "query" | "document"): Promise<number[]>;
