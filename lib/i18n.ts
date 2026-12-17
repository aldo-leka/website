export type Messages = Record<string, string>;
export type TemplateVars = Record<string, string | number>;
export type Translator = (key: string, vars?: TemplateVars) => string;

export function flattenMessages(
  input: unknown,
  prefix = "",
  out: Messages = {},
): Messages {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return out;
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      out[full] = value;
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      flattenMessages(value, full, out);
    }
  }
  return out;
}

export function interpolate(template: string, vars?: TemplateVars): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) =>
    Object.hasOwn(vars, name) ? String(vars[name]) : match,
  );
}

export function makeTranslator(
  messages: Messages,
  fallback: Messages,
): Translator {
  return (key: string, vars?: TemplateVars) => {
    const raw = Object.hasOwn(messages, key)
      ? messages[key]
      : Object.hasOwn(fallback, key)
        ? fallback[key]
        : key;
    return interpolate(raw, vars);
  };
}
