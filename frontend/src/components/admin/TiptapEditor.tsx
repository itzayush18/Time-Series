"use client";

import { useEffect, useRef, useState } from "react";
import {
  useEditor,
  useEditorState,
  EditorContent,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { closeHistory } from "@tiptap/pm/history";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  CodeXml,
  Highlighter,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo,
  RemoveFormatting,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo,
  X,
} from "lucide-react";
import { RichContent } from "@/components/GuideUI";
import { contentLink } from "@/lib/guide-content";

interface Props {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onNormalize?: (original: string, normalized: string) => void;
  savedRevision?: number;
}

export default function TiptapEditor({
  content,
  onChange,
  placeholder = "Start writing your guide…",
  disabled = false,
  onNormalize,
  savedRevision = 0,
}: Props) {
  const loaded = useRef<Editor | null>(null);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4, 5, 6] },
        link: {
          openOnClick: false,
          defaultProtocol: "https",
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight,
      Placeholder.configure({ placeholder }),
      TableKit.configure({ table: { resizable: false } }),
    ],
    content,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      transformPastedHTML: (html) =>
        html.replace(/(<\/?)h1(?=[\s>])/gi, "$1h2"),
      attributes: {
        class: "rich-content",
        role: "textbox",
        "aria-label": "Guide content",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  useEffect(() => {
    if (editor && (loaded.current !== editor || content !== editor.getHTML())) {
      loaded.current = editor;
      editor
        .chain()
        .setMeta("addToHistory", false)
        .setContent(content, { emitUpdate: false })
        .run();
      const normalized = editor.getHTML();
      if (normalized !== content) onNormalize?.(content, normalized);
    }
  }, [content, editor, onNormalize]);
  useEffect(() => {
    if (editor && savedRevision > 0)
      editor.view.dispatch(closeHistory(editor.state.tr));
  }, [editor, savedRevision]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [disabled, editor]);
  return editor ? (
    <EditorView editor={editor} disabled={disabled} />
  ) : (
    <div
      role="status"
      aria-label="Loading editor"
      className="h-96 animate-pulse rounded-xl border border-slate-200 bg-slate-50"
    />
  );
}

// Mount the subscription with a ready editor so short and empty documents
// render immediately, before the first selection or transaction occurs.
function EditorView({
  editor,
  disabled,
}: {
  editor: Editor;
  disabled: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const linkInput = useRef<HTMLInputElement>(null);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            html: e.getHTML(),
            text: e.getText(),
            undo: e.can().undo(),
            redo: e.can().redo(),
            heading:
              [1, 2, 3, 4, 5, 6].find((level) =>
                e.isActive("heading", { level }),
              ) ?? 0,
            active: [
              "bold",
              "italic",
              "underline",
              "strike",
              "highlight",
              "code",
              "bulletList",
              "orderedList",
              "blockquote",
              "codeBlock",
              "link",
              "table",
            ].filter((name) => e.isActive(name)),
            align:
              ["left", "center", "right"].find((textAlign) =>
                e.isActive({ textAlign }),
              ) ?? "left",
          }
        : null,
  });
  useEffect(() => {
    if (linkOpen) linkInput.current?.focus();
  }, [linkOpen]);
  if (!editor || !state)
    return (
      <div
        role="status"
        className="h-96 animate-pulse rounded-xl border border-slate-200 bg-slate-50"
        aria-label="Loading editor"
      />
    );

  const tool = (
    label: string,
    Icon: typeof Bold,
    action: () => void,
    active?: string,
    unavailable = false,
  ) => (
    <button
      type="button"
      key={label}
      title={label}
      aria-label={label}
      aria-pressed={active ? state.active.includes(active) : undefined}
      disabled={disabled || unavailable}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-amber-600 disabled:opacity-30 ${active && state.active.includes(active) ? "bg-amber-100 text-amber-900" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
  const divider = (
    <span aria-hidden="true" className="mx-1 h-5 w-px bg-slate-200" />
  );
  const words = state.text.trim() ? state.text.trim().split(/\s+/).length : 0;
  const closeLink = () => {
    setLinkOpen(false);
    setLinkError("");
    editor.commands.focus();
  };
  const applyLink = () => {
    const href = contentLink(linkUrl);
    if (!href) {
      setLinkError(
        "Use an https://, http://, mailto:, tel:, /path or #section link.",
      );
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link"))
      chain
        .insertContent({
          type: "text",
          text: href,
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    else chain.setLink({ href }).run();
    closeLink();
  };
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div
          role="group"
          aria-label="Editor view"
          className="flex gap-1 rounded-lg bg-slate-100 p-1"
        >
          {["Write", "Preview"].map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={preview === !!i}
              onClick={() => {
                setPreview(!!i);
                setLinkOpen(false);
              }}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${preview === !!i ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          {preview ? "Public page formatting" : "Start sections with Heading 2"}
        </span>
      </div>
      {!preview && (
        <>
          <div
            role="group"
            aria-label="Text formatting"
            className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 p-2"
          >
            {tool(
              "Undo",
              Undo,
              () => {
                editor.chain().focus().undo().run();
              },
              undefined,
              !state.undo,
            )}
            {tool(
              "Redo",
              Redo,
              () => {
                editor.chain().focus().redo().run();
              },
              undefined,
              !state.redo,
            )}
            {divider}
            <select
              aria-label="Text style"
              disabled={disabled}
              value={state.heading}
              onChange={(e) => {
                const level = Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6;
                if (level) editor.chain().focus().setHeading({ level }).run();
                else editor.chain().focus().setParagraph().run();
              }}
              className="mr-1 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
            >
              <option value="0">Paragraph</option>
              {[2, 3, 4, 5, 6].map((level) => (
                <option key={level} value={level}>
                  Heading {level}
                </option>
              ))}
            </select>
            {tool(
              "Bold",
              Bold,
              () => {
                editor.chain().focus().toggleBold().run();
              },
              "bold",
            )}
            {tool(
              "Italic",
              Italic,
              () => {
                editor.chain().focus().toggleItalic().run();
              },
              "italic",
            )}
            {tool(
              "Underline",
              Underline,
              () => {
                editor.chain().focus().toggleUnderline().run();
              },
              "underline",
            )}
            {tool(
              "Strikethrough",
              Strikethrough,
              () => {
                editor.chain().focus().toggleStrike().run();
              },
              "strike",
            )}
            {tool(
              "Highlight",
              Highlighter,
              () => {
                editor.chain().focus().toggleHighlight().run();
              },
              "highlight",
            )}
            {tool(
              "Inline code",
              Code,
              () => {
                editor.chain().focus().toggleCode().run();
              },
              "code",
            )}
            {divider}
            {tool(
              "Bullet list",
              List,
              () => {
                editor.chain().focus().toggleBulletList().run();
              },
              "bulletList",
            )}
            {tool(
              "Numbered list",
              ListOrdered,
              () => {
                editor.chain().focus().toggleOrderedList().run();
              },
              "orderedList",
            )}
            {tool(
              "Quote",
              Quote,
              () => {
                editor.chain().focus().toggleBlockquote().run();
              },
              "blockquote",
            )}
            {tool(
              "Code block",
              CodeXml,
              () => {
                editor.chain().focus().toggleCodeBlock().run();
              },
              "codeBlock",
            )}
            {tool("Divider", Minus, () => {
              editor.chain().focus().setHorizontalRule().run();
            })}
            {divider}
            {(["left", "center", "right"] as const).map((align, i) => (
              <button
                key={align}
                type="button"
                disabled={disabled}
                aria-label={`Align ${align}`}
                aria-pressed={state.align === align}
                title={`Align ${align}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().setTextAlign(align).run()}
                className={`rounded-md p-2 ${state.align === align ? "bg-amber-100 text-amber-900" : "text-slate-600 hover:bg-white"}`}
              >
                {
                  [
                    <AlignLeft key="l" className="h-4 w-4" />,
                    <AlignCenter key="c" className="h-4 w-4" />,
                    <AlignRight key="r" className="h-4 w-4" />,
                  ][i]
                }
              </button>
            ))}
            {divider}
            {tool(
              "Edit link",
              LinkIcon,
              () => {
                setLinkUrl(editor.getAttributes("link").href ?? "");
                setLinkError("");
                setLinkOpen((v) => !v);
              },
              "link",
            )}
            {tool(
              "Insert table",
              TableIcon,
              () => {
                editor
                  .chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run();
              },
              undefined,
              state.active.includes("table"),
            )}
            {tool("Clear formatting", RemoveFormatting, () => {
              editor.chain().focus().clearNodes().unsetAllMarks().run();
            })}
          </div>
          {state.active.includes("table") && (
            <div
              role="group"
              aria-label="Table actions"
              className="flex flex-wrap gap-2 border-b border-slate-200 bg-amber-50/50 p-3"
            >
              {(
                [
                  ["Add row", () => editor.chain().focus().addRowAfter().run()],
                  [
                    "Add column",
                    () => editor.chain().focus().addColumnAfter().run(),
                  ],
                  [
                    "Delete row",
                    () => editor.chain().focus().deleteRow().run(),
                  ],
                  [
                    "Delete column",
                    () => editor.chain().focus().deleteColumn().run(),
                  ],
                  [
                    "Toggle header",
                    () => editor.chain().focus().toggleHeaderRow().run(),
                  ],
                  [
                    "Delete table",
                    () => editor.chain().focus().deleteTable().run(),
                  ],
                ] as const
              ).map(([label, action]) => (
                <button
                  key={label}
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => action()}
                  className="content-button !px-2 !py-1 !text-xs"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {linkOpen && (
            <div
              role="group"
              aria-label="Link editor"
              className="border-b border-slate-200 bg-slate-50 p-4"
            >
              <label htmlFor="editor-link" className="content-label">
                Link address
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={linkInput}
                  id="editor-link"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") closeLink();
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyLink();
                    }
                  }}
                  placeholder="https://example.org"
                  className="content-input min-w-0 flex-1"
                  aria-invalid={!!linkError}
                  aria-describedby={linkError ? "editor-link-error" : undefined}
                />
                <button
                  type="button"
                  onClick={applyLink}
                  className="content-button content-button-primary"
                >
                  Apply link
                </button>
                <button
                  type="button"
                  className="content-button"
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .extendMarkRange("link")
                      .unsetLink()
                      .run();
                    closeLink();
                  }}
                >
                  Remove link
                </button>
                <button
                  type="button"
                  className="content-button"
                  aria-label="Close link editor"
                  onClick={closeLink}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {linkError && (
                <p
                  id="editor-link-error"
                  role="alert"
                  className="mt-2 text-xs text-red-600"
                >
                  {linkError}
                </p>
              )}
            </div>
          )}
        </>
      )}
      <div className="max-h-[65vh] min-h-[360px] overflow-y-auto">
        <div hidden={preview}>
          <EditorContent editor={editor} />
        </div>
        {preview && (
          <div className="p-6">
            <RichContent html={state.html} />
            {!state.text.trim() && (
              <p className="text-sm text-slate-400">
                Your preview will appear here as you write.
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
        <span>Paste formatted text · Tab adds a table cell</span>
        <span aria-live="off">
          {words} {words === 1 ? "word" : "words"} ·{" "}
          {state.text.length.toLocaleString()} characters
        </span>
      </div>
    </div>
  );
}
