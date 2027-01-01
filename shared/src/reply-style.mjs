const brief = { setting: "detail", value: "brief" };
const deep = { setting: "detail", value: "deep" };
const format = { setting: "format" };
const isMode = value => value === "auto" || value === "direct" || value === "teach";
const commands = new Map([
    ["auto", {setting:"mode", value:"auto"}],
    ["direct", {setting:"mode", value:"direct"}],
    ["teach", {setting:"mode", value:"teach"}],
    ["brief", brief],
    ["short", brief],
    ["deep", deep],
    ["detailed", deep],
    ["format", format],
    ["fmt", format],
]);
const isDetail = (value) => value === "brief" || value === "deep";
const isFormat = (value) => value === "paragraphs" || value === "bullets";
function fail(code, message) {
    return { ok: false, error: { code, message } };
}
export function resolveBehaviour(input, profile = {}) {
    if ((profile.mode !== undefined && !isMode(profile.mode)) ||
        (profile.detail !== undefined && !isDetail(profile.detail)) ||
        (profile.format !== undefined && !isFormat(profile.format))) {
        return fail("INVALID_PROFILE", "The selected profile contains an invalid behaviour setting.");
    }
    const explicit = {};
    const commandToken = /\/([a-z][a-z0-9-]*)(?=\s|$)/iy;
    const spaces = /[^\S\r\n\u2028\u2029]*/y;
    const parameter = /[^\s/][^\s]*/y;
    let offset = 0;
    for (;;) {
        commandToken.lastIndex = offset;
        const match = commandToken.exec(input);
        if (!match)
            break;
        const command = commands.get(match[1].toLowerCase());
        if (!command)
            return fail("UNKNOWN_COMMAND", `Unknown command ${match[0]}.`);
        spaces.lastIndex = commandToken.lastIndex;
        spaces.exec(input);
        offset = spaces.lastIndex;
        if (command.setting === "mode") {
            if (explicit.mode && explicit.mode !== command.value)
                return fail("CONFLICTING_COMMANDS", "Choose one mode: /auto, /direct or /teach.");
            explicit.mode = command.value;
            continue;
        }
        if (command.setting === "detail") {
            if (explicit.detail && explicit.detail !== command.value) {
                return fail("CONFLICTING_COMMANDS", "Choose either /brief or /deep for this message.");
            }
            explicit.detail = command.value;
            continue;
        }
        parameter.lastIndex = offset;
        const argument = parameter.exec(input);
        if (!argument)
            return fail("MISSING_PARAMETER", "Use /format bullets or /format paragraphs.");
        const value = argument[0].toLowerCase();
        if (!isFormat(value))
            return fail("INVALID_PARAMETER", "/format accepts bullets or paragraphs.");
        if (explicit.format && explicit.format !== value) {
            return fail("CONFLICTING_COMMANDS", "Choose one /format value for this message.");
        }
        explicit.format = value;
        spaces.lastIndex = parameter.lastIndex;
        spaces.exec(input);
        offset = spaces.lastIndex;
    }
    // A newline ends the command prefix. Preserve indentation in the user's message.
    const message = offset ? input.slice(offset).replace(/^(?:\r\n|[\r\n\u2028\u2029])/, "") : input;
    if (!message.trim())
        return fail("EMPTY_MESSAGE", "Add a message after the commands.");
    const settings = {};
    const mode = explicit.mode ?? profile.mode;
    if (mode) settings.mode = mode;
    const detail = explicit.detail ?? profile.detail;
    const outputFormat = explicit.format ?? profile.format;
    if (detail !== undefined)
        settings.detail = detail;
    if (outputFormat !== undefined)
        settings.format = outputFormat;
    return { ok: true, message, settings };
}

export function validStyle(style){
 return !!style && typeof style==="object" && !Array.isArray(style) &&
  Object.keys(style).every(k=>k==="mode"?isMode(style.mode):k==="detail"?isDetail(style.detail):k==="format"&&isFormat(style.format));
}
export function styleCommand(cmd){
 if(!cmd||typeof cmd!=="object"||Array.isArray(cmd))return false;
 if(cmd.op==="get")return Object.keys(cmd).length===1;
 return cmd.op==="save"&&Object.keys(cmd).length===3&&validStyle(cmd.style)&&!Object.hasOwn(cmd.style,"mode")&&
   Number.isSafeInteger(cmd.revision)&&cmd.revision>=0&&cmd.revision<2147483647;
}
export function presentAnswer(answer,settings){
 return settings.format==="bullets"?answer.trim().split(/\r?\n/).map(line=>line.trim())
   .filter(Boolean).map(line=>/^[-*•]\s/.test(line)?line:"- "+line).join("\n"):answer.trim();
}

// Pure routing. Never inspect account history, subject labels or source text.
export function answerPlan(question, mode="auto"){
 const text=question.trim().toLowerCase();
 if(mode==="teach")return {kind:"teach",why:"Teach was selected for this question."};
 if(mode==="direct")return {kind:"direct",why:"Direct was selected for this question."};
 if(!text)return {kind:"standard",why:"Type a question to see how Auto would answer."};
 if(/\b(?:why|explain|teach|walk me through|step.by.step|kaise|kyu+n?|kyon|samjha\w*|how (?:does|do|can|would|is|did))\b|कैसे|क्यों|समझा|समझाइ/u.test(text))
   return {kind:"teach",why:"The question asks how or why."};
 if(/^(?:please\s+)?(?:where|when|who|whose|which|how (?:many|much|long|often)|what (?:time|date|year|number|day))\b|\b(?:kab|kahaan?|kaun|kitn[aei])\b|कब|कहाँ|कितन|कौन/u.test(text))
   return {kind:"direct",why:"The question asks for a specific fact."};
 return {kind:"standard",why:"No clear cue for a fact or a walkthrough. Your reply style applies."};
}
