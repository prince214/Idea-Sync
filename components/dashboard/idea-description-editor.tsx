"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  type MouseEvent,
  type ReactNode,
} from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type IdeaDescriptionEditorHandle = {
  getHtml: () => string;
};

type IdeaDescriptionEditorProps = {
  contentHtml: string;
  editorKey: string;
  className?: string;
};

export const IdeaDescriptionEditor = forwardRef<
  IdeaDescriptionEditorHandle,
  IdeaDescriptionEditorProps
>(function IdeaDescriptionEditor({ contentHtml, editorKey, className }, ref) {
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          heading: { levels: [2, 3] },
        }),
        Placeholder.configure({
          placeholder: "Write a description…",
        }),
      ],
      content: contentHtml,
      editorProps: {
        attributes: {
          class:
            "tiptap min-h-[140px] px-3 py-2 focus:outline-none",
        },
      },
      immediatelyRender: false,
    },
    [editorKey]
  );

  useImperativeHandle(
    ref,
    () => ({
      getHtml: () => editor?.getHTML() ?? contentHtml,
    }),
    [editor, contentHtml]
  );

  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(contentHtml, { emitUpdate: false });
    // Only reset document when opening a different idea (editorKey).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- contentHtml tied to editorKey
  }, [editor, editorKey]);

  if (!editor) {
    return (
      <div className="min-h-[180px] animate-pulse rounded-lg border border-white/10 bg-black/20" />
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-white/10 bg-black/20",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b border-white/10 bg-black/30 px-1 py-1">
        <ToolbarButton
          active={editor.isActive("bold")}
          label="Bold"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("italic")}
          label="Italic"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("strike")}
          label="Strikethrough"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="size-3.5" />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-white/10" />
        <ToolbarButton
          active={editor.isActive("bulletList")}
          label="Bullet list"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("orderedList")}
          label="Ordered list"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("heading", { level: 2 })}
          label="Heading"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          <span className="text-xs font-bold">H</span>
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
});

function ToolbarButton({
  active,
  label,
  onMouseDown,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onMouseDown?: (e: MouseEvent) => void;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "text-muted-foreground",
        active && "bg-white/10 text-foreground"
      )}
      onMouseDown={onMouseDown}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}