import React, { useState } from 'react';
import { X, Globe, EyeOff, Plus } from 'lucide-react';

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  coverImage: string;
  tags: string[];
  visibility: 'public' | 'unlisted';
  publishing: boolean;
  onConfirmPublish: (tags: string[], visibility: 'public' | 'unlisted') => void;
}

const SUGGESTED_TAGS = [
  'Gaming',
  'Video Editing',
  'General',
  'Game Reviews',
  'Premiere Pro',
  'DaVinci Resolve',
  'After Effects',
  'Esports',
  'Setup & Gear',
];

export function PublishModal({
  open,
  onClose,
  title,
  subtitle,
  coverImage,
  tags: initialTags,
  visibility: initialVisibility,
  publishing,
  onConfirmPublish,
}: PublishModalProps) {
  const [tags, setTags] = useState<string[]>(initialTags);
  const [tagInput, setTagInput] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'unlisted'>(initialVisibility);

  if (!open) return null;

  function addTag(raw: string) {
    const clean = raw.trim();
    if (!clean || tags.length >= 5) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
    setTags([...tags, clean]);
    setTagInput('');
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#121216] rounded-3xl max-w-2xl w-full p-7 shadow-2xl border border-[#D7E2EA]/25 relative text-[#D7E2EA]">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-[#D7E2EA]/60 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold uppercase tracking-tight text-white mb-6">
          Story Preview &amp; Publishing
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#BBCCD7]/70 mb-2">
              Public Feed Preview
            </p>
            <div className="rounded-2xl border border-white/15 p-4 bg-[#0C0C0C]">
              {coverImage ? (
                <img
                  src={coverImage}
                  alt={title}
                  className="w-full h-36 object-cover rounded-xl mb-3"
                />
              ) : (
                <div className="w-full h-28 rounded-xl bg-white/5 flex items-center justify-center text-xs text-[#D7E2EA]/50 mb-3">
                  No cover image selected
                </div>
              )}
              <h3 className="font-bold text-white text-base leading-snug line-clamp-2">
                {title || 'Untitled story'}
              </h3>
              <p className="text-xs text-[#D7E2EA]/65 mt-1 line-clamp-2">
                {subtitle || 'Your story excerpt will appear here in the public feed.'}
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#BBCCD7]/70 mb-2">
                Add Topics (up to 5)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D7E2EA] text-[#0C0C0C] text-xs font-medium"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      className="hover:opacity-60 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              {tags.length < 5 && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a topic & press Enter..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#0C0C0C] border border-white/15 text-sm text-white outline-none focus:border-[#B600A8]"
                  />
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).slice(0, 8).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addTag(s)}
                    className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#D7E2EA] cursor-pointer"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#BBCCD7]/70 mb-2">
                Visibility
              </label>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    visibility === 'public'
                      ? 'border-pink-500 bg-pink-500/10'
                      : 'border-white/15 hover:border-white/30'
                  }`}
                >
                  <Globe className={`w-4 h-4 mt-0.5 ${visibility === 'public' ? 'text-pink-400' : 'text-[#D7E2EA]/60'}`} />
                  <div>
                    <p className="text-sm font-semibold text-white">Public</p>
                    <p className="text-xs text-[#D7E2EA]/60">Listed on the public feed &amp; portfolio for everyone.</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('unlisted')}
                  className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    visibility === 'unlisted'
                      ? 'border-[#D7E2EA] bg-white/5'
                      : 'border-white/15 hover:border-white/30'
                  }`}
                >
                  <EyeOff className="w-4 h-4 mt-0.5 text-[#D7E2EA]/60" />
                  <div>
                    <p className="text-sm font-semibold text-white">Unlisted</p>
                    <p className="text-xs text-[#D7E2EA]/60">Only accessible by people who have the direct URL.</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-7 pt-5 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs uppercase tracking-wider font-medium text-[#D7E2EA]/70 hover:bg-white/10 cursor-pointer"
          >
            Back to editor
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => onConfirmPublish(tags, visibility)}
            className="px-6 py-2 rounded-full text-white text-xs uppercase tracking-widest font-medium transition disabled:opacity-50 cursor-pointer"
            style={{
              background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
              outline: '1.5px solid #FFFFFF',
              outlineOffset: '-2px',
            }}
          >
            {publishing ? 'Publishing...' : 'Publish now'}
          </button>
        </div>
      </div>
    </div>
  );
}
