import type {
  BehaviourDetail,
  BehaviourErrorCode,
  BehaviourFormat,
  BehaviourResolution,
  BehaviourSettings,
} from "@second-brain/shared";

type Command = { setting: "detail"; value: BehaviourDetail } | { setting: "format" };

const brief: Command = { setting: "detail", value: "brief" };
const deep: Command = { setting: "detail", value: "deep" };
const format: Command = { setting: "format" };
const commands = new Map<string, Command>([
  ["brief", brief],
  ["short", brief],
  ["deep", deep],
  ["detailed", deep],
  ["format", format],
  ["fmt", format],
]);

const isDetail = (value: unknown): value is BehaviourDetail =>
  value === "brief" || value === "deep";
const isFormat = (value: unknown): value is BehaviourFormat =>
  value === "paragraphs" || value === "bullets";

function fail(code: BehaviourErrorCode, message: string): BehaviourResolution {
  return { ok: false, error: { code, message } };
}

export function resolveBehaviour(
  input: string,
  profile: Readonly<BehaviourSettings> = {},
): BehaviourResolution {
  if ((profile.detail !== undefined && !isDetail(profile.detail)) ||
      (profile.format !== undefined && !isFormat(profile.format))) {
    return fail("INVALID_PROFILE", "The selected profile contains an invalid behaviour setting.");
  }

  const explicit: BehaviourSettings = {};
  const commandToken = /\/([a-z][a-z0-9-]*)(?=\s|$)/iy;
  const spaces = /[^\S\r\n\u2028\u2029]*/y;
  const parameter = /[^\s/][^\s]*/y;
  let offset = 0;

  for (;;) {
    commandToken.lastIndex = offset;
    const match = commandToken.exec(input);
    if (!match) break;

    const command = commands.get(match[1].toLowerCase());
    if (!command) return fail("UNKNOWN_COMMAND", `Unknown command ${match[0]}.`);
    spaces.lastIndex = commandToken.lastIndex;
    spaces.exec(input);
    offset = spaces.lastIndex;

    if (command.setting === "detail") {
      if (explicit.detail && explicit.detail !== command.value) {
        return fail("CONFLICTING_COMMANDS", "Choose either /brief or /deep for this message.");
      }
      explicit.detail = command.value;
      continue;
    }

    parameter.lastIndex = offset;
    const argument = parameter.exec(input);
    if (!argument) return fail("MISSING_PARAMETER", "Use /format bullets or /format paragraphs.");
    const value = argument[0].toLowerCase();
    if (!isFormat(value)) return fail("INVALID_PARAMETER", "/format accepts bullets or paragraphs.");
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
  if (!message.trim()) return fail("EMPTY_MESSAGE", "Add a message after the commands.");

  const settings: BehaviourSettings = {};
  const detail = explicit.detail ?? profile.detail;
  const outputFormat = explicit.format ?? profile.format;
  if (detail !== undefined) settings.detail = detail;
  if (outputFormat !== undefined) settings.format = outputFormat;

  return { ok: true, message, settings };
}
