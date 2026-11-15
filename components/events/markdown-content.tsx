import ReactMarkdown, { type Components } from "react-markdown";

import { cn } from "@/lib/utils";

/**
 * Markdown renderer shared by the organizer editor preview and the public
 * event page.
 *
 * Safety notes:
 *  - `react-markdown` does not render raw HTML, so stored `<script>` never
 *    executes (the server also strips embedded active content).
 *  - Links are forced to open in a new tab with `noopener noreferrer`.
 *  - Inline images are rendered as links instead of `<img>` so arbitrary
 *    external hosts cannot track visitors. Use the event Cover Image field for
 *    real imagery.
 */
const markdownComponents: Components = {
  h1: ({ children }) => (
    <h2 className="mt-6 mb-2 font-heading text-xl font-semibold first:mt-0">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h3 className="mt-6 mb-2 font-heading text-lg font-semibold first:mt-0">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="mt-5 mb-1.5 font-heading text-base font-semibold first:mt-0">
      {children}
    </h4>
  ),
  h4: ({ children }) => (
    <h5 className="mt-4 mb-1 text-sm font-semibold first:mt-0">{children}</h5>
  ),
  h5: ({ children }) => (
    <h6 className="mt-4 mb-1 text-sm font-semibold first:mt-0">{children}</h6>
  ),
  h6: ({ children }) => (
    <p className="mt-4 mb-1 text-sm font-semibold first:mt-0">{children}</p>
  ),
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-border pl-3 text-muted-foreground italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-5 border-border" />,
  code: ({ children, className }) => {
    const isBlock = Boolean(className);

    if (isBlock) {
      return <code className={cn("font-mono text-xs", className)}>{children}</code>;
    }

    return (
      <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">
      {children}
    </pre>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-primary underline underline-offset-4 hover:no-underline"
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) =>
    typeof src === "string" && src ? (
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-primary underline underline-offset-4"
      >
        {alt || "Lihat gambar"}
      </a>
    ) : null,
};

export function MarkdownContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "text-sm leading-relaxed text-muted-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className,
      )}
    >
      <ReactMarkdown components={markdownComponents}>{content}</ReactMarkdown>
    </div>
  );
}
