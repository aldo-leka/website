import { Fragment, type ReactNode } from "react";

export type TagRenderers = Record<string, (children: ReactNode) => ReactNode>;

function renderLines(text: string, keyPrefix: string): ReactNode {
  if (!text.includes("\n")) return text;
  const parts = text.split("\n");
  return parts.map((part, index) => (
    <Fragment key={`${keyPrefix}-${index}`}>
      {index > 0 ? <br /> : null}
      {part}
    </Fragment>
  ));
}

// Safely parses inline <tag>...</tag> placeholders (no HTML injection) and preserves \n line breaks.
export function renderRich(
  text: string,
  tags: TagRenderers = {},
  keyPrefix = "r",
): ReactNode {
  const tokenPattern = /<([a-zA-Z0-9_]+)>([\s\S]*?)<\/\1>/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let count = 0;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <Fragment key={`${keyPrefix}-t-${count++}`}>
          {renderLines(text.slice(lastIndex, match.index), `${keyPrefix}-l-${count}`)}
        </Fragment>,
      );
    }
    const [, tagName, inner] = match;
    const renderer = Object.hasOwn(tags, tagName) ? tags[tagName] : undefined;
    const children = renderRich(inner, tags, `${keyPrefix}-c-${count}`);
    nodes.push(
      <Fragment key={`${keyPrefix}-e-${count++}`}>
        {renderer ? renderer(children) : children}
      </Fragment>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <Fragment key={`${keyPrefix}-t-${count++}`}>
        {renderLines(text.slice(lastIndex), `${keyPrefix}-l-${count}`)}
      </Fragment>,
    );
  }

  return nodes.length === 1 ? nodes[0] : nodes;
}

export function LegalTranslationNote({
  locale,
  text,
}: {
  locale: string;
  text: string;
}) {
  if (locale === "en") return null;
  return <p className="translation-note">{text}</p>;
}
