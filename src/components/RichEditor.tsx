import React, { useEffect, useRef } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  Quote,
  List,
  ListOrdered,
  Code2,
  Image as ImageIcon,
  Link2,
  Minus,
  Video,
} from 'lucide-react';
import { api } from '../api';

interface RichEditorProps {
  initialHtml: string;
  onChange: (html: string) => void;
}

export function RichEditor({ initialHtml, onChange }: RichEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastLoadedRef = useRef<string>('');

  useEffect(() => {
    if (editorRef.current && initialHtml !== lastLoadedRef.current) {
      if (editorRef.current.innerHTML !== initialHtml) {
        editorRef.current.innerHTML = initialHtml || '<p><br></p>';
      }
      lastLoadedRef.current = initialHtml;
    }
  }, [initialHtml]);

  function emitChange() {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    lastLoadedRef.current = html;
    onChange(html);
  }

  function exec(cmd: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    emitChange();
  }

  function insertCodeBlock() {
    editorRef.current?.focus();
    const sel = window.getSelection()?.toString() || 'console.log("Hello world");';
    const escaped = sel
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    document.execCommand('insertHTML', false, `<pre><code>${escaped}</code></pre><p><br></p>`);
    emitChange();
  }

  function insertLink() {
    const url = window.prompt('Enter URL (https://...)');
    if (!url) return;
    exec('createLink', url);
  }

  function insertYouTube() {
    const raw = window.prompt('Paste a YouTube video URL (for Gaming clips or Editing tutorials):');
    if (!raw) return;
    const match = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (!match) {
      alert('Please enter a valid YouTube URL (e.g. https://www.youtube.com/watch?v=...)');
      return;
    }
    const videoId = match[1];
    editorRef.current?.focus();
    document.execCommand(
      'insertHTML',
      false,
      `<iframe src="https://www.youtube.com/embed/${videoId}" title="Embedded video" allowfullscreen loading="lazy"></iframe><p><br></p>`
    );
    emitChange();
  }

  async function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.uploadImage(String(reader.result), file.name);
        editorRef.current?.focus();
        document.execCommand(
          'insertHTML',
          false,
          `<img src="${res.url}" alt="${file.name.replace(/"/g, '')}" /><p><br></p>`
        );
        emitChange();
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Image upload failed');
      }
    };
    reader.readAsDataURL(file);
  }

  const ToolbarBtn = ({
    onClick,
    title,
    children,
  }: {
    onClick: () => void;
    title: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className="p-2 rounded-lg text-[#D7E2EA]/75 hover:text-white hover:bg-white/10 transition cursor-pointer"
    >
      {children}
    </button>
  );

  return (
    <div>
      <div className="sticky top-16 z-20 bg-[#14141A]/95 backdrop-blur-sm border border-[#D7E2EA]/20 rounded-xl px-2 py-1.5 mb-6 flex items-center flex-wrap gap-0.5 shadow-lg">
        <ToolbarBtn onClick={() => exec('bold')} title="Bold (Ctrl+B)">
          <Bold className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => exec('italic')} title="Italic (Ctrl+I)">
          <Italic className="w-4 h-4" />
        </ToolbarBtn>
        <div className="w-px h-5 bg-white/15 mx-1" />
        <ToolbarBtn onClick={() => exec('formatBlock', '<h2>')} title="Section Heading">
          <Heading2 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => exec('formatBlock', '<h3>')} title="Subheading">
          <Heading3 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => exec('formatBlock', '<blockquote>')} title="Pull Quote">
          <Quote className="w-4 h-4" />
        </ToolbarBtn>
        <div className="w-px h-5 bg-white/15 mx-1" />
        <ToolbarBtn onClick={() => exec('insertUnorderedList')} title="Bullet List">
          <List className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => exec('insertOrderedList')} title="Numbered List">
          <ListOrdered className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={insertCodeBlock} title="Code Block">
          <Code2 className="w-4 h-4" />
        </ToolbarBtn>
        <div className="w-px h-5 bg-white/15 mx-1" />
        <ToolbarBtn onClick={insertLink} title="Insert Link">
          <Link2 className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => fileInputRef.current?.click()} title="Upload Image">
          <ImageIcon className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={insertYouTube} title="Embed YouTube Video">
          <Video className="w-4 h-4" />
        </ToolbarBtn>
        <ToolbarBtn onClick={() => exec('insertHorizontalRule')} title="Section Divider">
          <Minus className="w-4 h-4" />
        </ToolbarBtn>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={handleImageFile}
        />
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        data-placeholder="Write your gaming guide, video editing breakdown, or general story..."
        className="prose-editorial min-h-[380px] outline-none pb-24"
      />
    </div>
  );
}
