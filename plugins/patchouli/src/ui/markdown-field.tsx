import React, { createContext, useContext, useMemo, useRef, useLayoutEffect, useState } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";

type Element = NonNullable<ExtraProps["node"]>;
type Root = Parameters<ReturnType<typeof rehypeKatex>>[0];

// KaTeX replaces the original nodes. Keep each parser range on an outer span,
// including the pre node for display math. Never match by formula text.
function renderMath() {
  const render = rehypeKatex();
  return (tree: Root, file: Parameters<typeof render>[1]) => {
    function visit(parent: Root | Element) {
      parent.children.forEach((node, index) => {
        if (node.type !== "element") return;
        const code = node.tagName === "pre" ? node.children[0] : node;
        if (code?.type !== "element" || code.tagName !== "code" ||
            !Array.isArray(code.properties.className) || !code.properties.className.includes("language-math")) {
          visit(node);
          return;
        }
        const fragment: Root = { type: "root", children: [node] };
        const before = file.messages.length;
        render(fragment, file);
        const failed = file.messages.length > before;
        parent.children[index] = {
          type: "element", tagName: "span", position: node.position,
          properties: { className: ["formula", node.tagName === "pre" ? "display" : "inline", ...(failed ? ["math-error"] : [])] },
          children: failed ? [{ type: "text", value: "Invalid formula · Click to correct" }]
            : fragment.children.filter(child => child.type !== "doctype"),
        };
      });
    }
    visit(tree);
    // Preserve the Markdown ranges of complete paragraphs, lists and code
    // blocks. A click inside one block leaves its neighbours typeset.
    tree.children = tree.children.map(node => {
      if (node.type !== "element" || !node.position) return node;
      return {
        type: "element", tagName: "div", position: node.position,
        properties: { className: ["prose-block"] }, children: [node],
      };
    });
  };
}

interface Range { start: number; end: number }
interface Edit extends Range { original: string; kind: "formula" | "block" }

const Editor = createContext<{
  label: string;
  active?: Edit;
  begin: (range: Range, kind: Edit["kind"]) => void;
  change: (source: string) => void;
  close: () => void;
} | null>(null);

function fitSource(field: HTMLTextAreaElement) {
  field.style.height = "auto";
  field.style.height = Math.min(320, field.scrollHeight + 2) + "px";
}

function FormulaSpan({ node, className, children, ...props }: React.ComponentProps<"span"> & ExtraProps) {
  const editor = useContext(Editor);
  const start = node?.position?.start.offset;
  const end = node?.position?.end.offset;
  if (!editor || start === undefined || end === undefined || !className?.startsWith("formula ")) {
    return <span className={className} {...props}>{children}</span>;
  }
  const { active, begin, change, close, label } = editor;
  if (active?.kind === "formula" && active.start === start) {
    const source = active.original.slice(start, end);
    return <textarea autoFocus spellCheck={false} className={className + " formula-source"}
      aria-label={label + " formula LaTeX"} defaultValue={source}
      rows={Math.min(10, source.split("\n").length)}
      style={{ width: className.includes("display") ? "100%" : Math.max(12, source.length + 4) + "ch" }}
      onFocus={event => {
        const field = event.currentTarget;
        fitSource(field);
        // Start inside the delimiters so typing immediately extends the formula.
        const caret = field.value.search(/(?:\n[ \t]*)?\$+$/);
        if (caret > 0) field.setSelectionRange(caret, caret);
      }}
      onInput={event => fitSource(event.currentTarget)}
      onChange={event => change(event.currentTarget.value)}
      onBlur={close}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" || (event.key === "Enter" && (event.metaKey || event.ctrlKey))) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }} />;
  }
  return <button type="button" className={className} title="Click to edit LaTeX"
    onMouseDown={event => {
      // Keep the target under the pointer until click, even across fields.
      if (event.currentTarget.ownerDocument.activeElement?.matches("textarea")) event.preventDefault();
    }}
    onClick={event => { event.preventDefault(); begin({ start, end }, "formula"); }}>
    {children}
  </button>;
}

function ProseBlock({ node, children, ...props }: React.ComponentProps<"div"> & ExtraProps) {
  const editor = useContext(Editor);
  const start = node?.position?.start.offset;
  const end = node?.position?.end.offset;
  if (!editor || start === undefined || end === undefined || props.className !== "prose-block") {
    return <div {...props}>{children}</div>;
  }
  const { active, begin, close, change, label } = editor;
  if (active?.kind === "block" && active.start === start) {
    return <textarea className="block-source" autoFocus aria-label={label + " block Markdown"}
      defaultValue={active.original.slice(start, end)} rows={1}
      onFocus={event => fitSource(event.currentTarget)} onInput={event => fitSource(event.currentTarget)}
      onChange={event => change(event.currentTarget.value)} onBlur={close}
      onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Escape") event.currentTarget.blur(); }} />;
  }
  return <div {...props} onMouseDown={event => {
    if (document.activeElement?.matches("textarea") && !(event.target as HTMLElement).closest("button,textarea,a")) event.preventDefault();
  }} onClick={event => {
    if (event.defaultPrevented || (event.target as HTMLElement).closest("button,textarea,a") ||
        event.currentTarget.closest("fieldset:disabled") || window.getSelection()?.isCollapsed === false) return;
    // Clicking outside an inline equation should typeset it, even when
    // the pointer is still in the same paragraph.
    if (active?.kind === "formula" && active.start >= start && active.end <= end) {
      close();
      return;
    }
    begin({ start, end }, "block");
  }}>{children}</div>;
}

const components: Components = {
  span: FormulaSpan, div: ProseBlock,
  img: ({ alt }) => <span className="image-placeholder">[Remote image omitted{alt ? ": " + alt : ""}]</span>,
};

export function RenderedMarkdown({ value }: { value: string }) {
  return <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[renderMath]} components={components}>
    {value || "_None._"}
  </Markdown>;
}

export function MarkdownField({ id, label, value, rows, onChange, compact = false }: {
  id: string; label: string; value: string; rows: number; onChange: (value: string) => void; compact?: boolean;
}) {
  const [editingText, setEditingText] = useState(false);
  const textEditor = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { if (editingText) textEditor.current?.focus(); }, [editingText]);
  const [active, setActive] = useState<Edit>();
  // Freeze the parsed ranges while typing and update the actual draft immediately.
  const markdown = active?.original ?? value;
  const rendered = useMemo(() => <RenderedMarkdown value={markdown} />, [markdown]);
  const edit = <button type="button" className="pencil" aria-label={label + " Markdown"} title="Edit Markdown"
    onMouseDown={event => event.preventDefault()}
    onClick={() => { setActive(undefined); setEditingText(true); }}>
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 16 17 3a2 2 0 0 1 3 3L7 19l-4 1zM14 6l4 4" />
    </svg>
  </button>;

  return <div className={compact ? "markdown-field compact" : "markdown-field"}>
    {compact ? edit : <h2 data-heading={label}>{label}{edit}</h2>}
    <textarea hidden={!editingText} id={id} rows={rows} value={value}
      ref={textEditor}
      aria-label={label + " Markdown source"} onChange={event => onChange(event.target.value)}
      onBlur={() => setEditingText(false)}
      onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Escape") event.currentTarget.blur(); }} />
    <div hidden={editingText} className="markdown-preview" data-preview-for={label.toLowerCase()} aria-label={label + " rendered Markdown preview"}
      onClick={event => { if (!value && !event.currentTarget.closest("fieldset:disabled")) setEditingText(true); }}>
      <Editor.Provider value={{
        label, active,
        begin: ({ start, end }, kind) => {
          // Ranges belong to the frozen tree until focus moves.
          const delta = value.length - markdown.length;
          const adjust = (offset: number) => active && offset >= active.end ? offset + delta : offset;
          setActive({ start: adjust(start), end: adjust(end), original: value, kind });
        },
        change: source => {
          if (active) onChange(markdown.slice(0, active.start) + source + markdown.slice(active.end));
        },
        close: () => setActive(undefined),
      }}>{rendered}</Editor.Provider>
    </div>
  </div>;
}
