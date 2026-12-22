import React from "react";

/**
 * Renders inline **bold** and `code` formatting safely as React nodes.
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong
          key={index}
          className="font-semibold text-light-on-surface dark:text-dark-on-surface"
        >
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={index}
          className="rounded-sm bg-light-surface-container dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-1.5 py-0.5 font-mono text-mono-sm text-light-primary dark:text-dark-primary"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={index}>{token}</React.Fragment>;
  });
}

/**
 * Simple, safe Markdown renderer for Gemini study summaries.
 */
export default function SummaryDisplay({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let bulletItems: string[] = [];
  let keyCounter = 0;

  function flushBullets() {
    if (bulletItems.length === 0) return;
    blocks.push(
      <ul
        key={`list-${keyCounter++}`}
        className="my-3 space-y-2 pl-5 list-disc marker:text-accent-violet dark:marker:text-dark-primary font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed"
      >
        {bulletItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    bulletItems = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushBullets();
      continue;
    }

    if (line.startsWith("### ")) {
      flushBullets();
      blocks.push(
        <h4
          key={`h4-${keyCounter++}`}
          className="mt-5 mb-2 font-label text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary"
        >
          {renderInline(line.slice(4))}
        </h4>
      );
      continue;
    }

    if (line.startsWith("## ") || line.startsWith("# ")) {
      flushBullets();
      const headingText = line.startsWith("## ") ? line.slice(3) : line.slice(2);
      blocks.push(
        <h3
          key={`h3-${keyCounter++}`}
          className="mt-6 first:mt-0 mb-2.5 flex items-center gap-2 font-title text-title-md text-light-on-surface dark:text-dark-on-surface border-b border-light-outline-variant dark:border-dark-outline-variant pb-2"
        >
          {renderInline(headingText)}
        </h3>
      );
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      bulletItems.push(line.replace(/^[-*•]\s+/, ""));
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      bulletItems.push(line.replace(/^\d+\.\s+/, ""));
      continue;
    }

    flushBullets();
    blocks.push(
      <p
        key={`p-${keyCounter++}`}
        className="my-2.5 font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed max-w-prose"
      >
        {renderInline(line)}
      </p>
    );
  }

  flushBullets();

  return <div className="space-y-1">{blocks}</div>;
}
