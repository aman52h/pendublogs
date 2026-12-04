import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ImagePlus, Trash2, Check, Loader2, ArrowLeft, Palette } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { RichEditor } from '../components/RichEditor';
import { PublishModal } from '../components/PublishModal';
import { Avatar } from '../components/Avatar';
import { BrandIcon } from '../components/BrandIcon';

const ORIGINAL_COVER_PRESETS = [
  { label: 'Gaming Grid', url: '/covers/gaming-arena.svg' },
  { label: 'FPS Telemetry', url: '/covers/fps-telemetry.svg' },
  { label: 'Video Timeline', url: '/covers/video-timeline.svg' },
  { label: 'Speed-Ramp', url: '/covers/after-effects-motion.svg' },
  { label: '3D Lighting', url: '/covers/cinematic-lighting.svg' },
  { label: 'Creator Desk', url: '/covers/creator-desk.svg' },
  { label: 'Open Studio', url: '/covers/open-studio.svg' },
];

export function WritePage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading, openAuthModal, refreshUser } = useAuth();

  const [postId, setPostId] = useState<number | null>(id ? Number(id) : null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [contentHtml, setContentHtml] = useState('<p><br></p>');
  const [coverImage, setCoverImage] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<'public' | 'unlisted'>('public');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  const [loadingStory, setLoadingStory] = useState(!!id);
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [coverUrlInput, setCoverUrlInput] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      openAuthModal('login');
    }
  }, [authLoading, user, openAuthModal]);

  useEffect(() => {
    if (!id || !user) return;
    setLoadingStory(true);
    api
      .getPostById(Number(id))
      .then(({ post }) => {
        setPostId(post.id);
        setTitle(post.title === 'Untitled story' ? '' : post.title);
        setSubtitle(post.subtitle);
        setContentHtml(post.contentHtml || '<p><br></p>');
        setCoverImage(post.coverImage);
        setTags(post.tags);
        setVisibility(post.visibility);
        setStatus(post.status);
      })
      .catch(() => navigate('/me/stories'))
      .finally(() => setLoadingStory(false));
  }, [id, user, navigate]);

  async function saveDraft(
    targetStatus: 'draft' | 'published' = status,
    overrideTags = tags,
    overrideVis = visibility
  ) {
    if (!user) {
      openAuthModal('login');
      return null;
    }
    setSavingState('saving');
    try {
      const payload = {
        title: title.trim() || 'Untitled story',
        subtitle: subtitle.trim(),
        contentHtml,
        coverImage: coverImage.trim(),
        tags: overrideTags,
        status: targetStatus,
        visibility: overrideVis,
      };

      let saved;
      if (postId) {
        const res = await api.updatePost(postId, payload);
        saved = res.post;
      } else {
        const res = await api.createPost(payload);
        saved = res.post;
        setPostId(saved.id);
      }
      setStatus(saved.status);
      setSavingState('saved');
      return saved;
    } finally {
      setTimeout(() => setSavingState('idle'), 2000);
    }
  }

  async function handlePublishConfirm(finalTags: string[], finalVis: 'public' | 'unlisted') {
    setPublishing(true);
    try {
      setTags(finalTags);
      setVisibility(finalVis);
      const saved = await saveDraft('published', finalTags, finalVis);
      await refreshUser();
      setPublishOpen(false);
      if (saved) {
        navigate(`/post/${saved.slug}`);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not publish story');
    } finally {
      setPublishing(false);
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.uploadImage(String(reader.result), file.name);
        setCoverImage(res.url);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Cover upload failed');
      }
    };
    reader.readAsDataURL(file);
  }

  if (loadingStory) {
    return <div className="min-h-screen bg-[#0C0C0C] flex items-center justify-center text-[#D7E2EA]">Loading editor...</div>;
  }

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
      <header className="sticky top-0 z-30 bg-[#0C0C0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/blogs" className="inline-flex items-center gap-2">
              <BrandIcon className="w-7 h-7" />
              <span className="hero-heading text-xl font-black uppercase tracking-tight">Pendublogs</span>
            </Link>
            <span className="text-xs text-[#D7E2EA]/50">
              {status === 'published' ? 'Published' : 'Draft'} · {user?.name || 'Studio'}
            </span>
            {savingState === 'saving' && (
              <span className="inline-flex items-center gap-1 text-xs text-[#D7E2EA]/60">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving...
              </span>
            )}
            {savingState === 'saved' && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <Check className="w-3 h-3" /> Saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => saveDraft('draft')}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-white/25 hover:border-white text-[#D7E2EA] transition cursor-pointer"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal('login');
                  return;
                }
                setPublishOpen(true);
              }}
              className="px-5 py-1.5 rounded-full text-xs uppercase tracking-wider font-medium text-white transition cursor-pointer"
              style={{
                background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
                outline: '1.5px solid #FFFFFF',
                outlineOffset: '-2px',
              }}
            >
              {status === 'published' ? 'Update & Publish' : 'Publish'}
            </button>
            {user && <Avatar name={user.name} src={user.avatarUrl} size="sm" />}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20">
        <Link
          to="/me/stories"
          className="inline-flex items-center gap-1.5 text-xs text-[#D7E2EA]/55 hover:text-white mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to My Stories
        </Link>

        <div className="mb-6">
          {coverImage ? (
            <div className="relative rounded-2xl overflow-hidden border border-white/15">
              <img src={coverImage} alt="Story cover" className="w-full max-h-80 object-cover" />
              <button
                type="button"
                onClick={() => setCoverImage('')}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove cover
              </button>
            </div>
          ) : (
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={() => coverFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Upload cover image
              </button>
              <button
                type="button"
                onClick={() => setCoverUrlInput((v) => !v)}
                className="text-xs text-[#D7E2EA]/60 hover:text-white px-2 py-1 cursor-pointer"
              >
                or paste image URL
              </button>
              <span className="text-white/20 hidden sm:inline">|</span>
              <span className="inline-flex items-center gap-1 text-xs text-[#D7E2EA]/60">
                <Palette className="w-3.5 h-3.5" /> Free presets:
              </span>
              {ORIGINAL_COVER_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setCoverImage(preset.url)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-[#D7E2EA] font-medium transition cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
              <input
                ref={coverFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleCoverUpload}
              />
            </div>
          )}

          {coverUrlInput && !coverImage && (
            <div className="mt-2.5 flex gap-2">
              <input
                type="url"
                placeholder="https://your-site.com/cover-image.jpg"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setCoverImage((e.target as HTMLInputElement).value.trim());
                    setCoverUrlInput(false);
                  }
                }}
                onBlur={(e) => {
                  if (e.target.value.trim()) {
                    setCoverImage(e.target.value.trim());
                    setCoverUrlInput(false);
                  }
                }}
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#14141A] border border-white/20 text-sm text-white outline-none focus:border-[#B600A8]"
              />
            </div>
          )}
        </div>

        <textarea
          rows={1}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
          }}
          placeholder="Title"
          className="w-full resize-none overflow-hidden bg-transparent border-0 outline-none text-4xl sm:text-5xl font-black tracking-tight text-white placeholder:text-white/20 leading-tight mb-3"
        />

        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Add a subtitle or brief summary..."
          className="w-full bg-transparent border-0 outline-none text-lg sm:text-xl font-light text-[#D7E2EA]/65 placeholder:text-white/20 mb-6"
        />

        <RichEditor initialHtml={contentHtml} onChange={setContentHtml} />
      </main>

      <PublishModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={title}
        subtitle={subtitle}
        coverImage={coverImage}
        tags={tags}
        visibility={visibility}
        publishing={publishing}
        onConfirmPublish={handlePublishConfirm}
      />
    </div>
  );
}
