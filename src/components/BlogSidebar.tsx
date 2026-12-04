import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { TagCount, User } from '../types';
import { Avatar } from './Avatar';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

interface BlogSidebarProps {
  tags: TagCount[];
  selectedTag: string;
  onSelectTag: (tag: string) => void;
  topWriters: User[];
  onFollowUpdated?: (userId: number, isFollowing: boolean) => void;
}

export function BlogSidebar({
  tags,
  selectedTag,
  onSelectTag,
  topWriters,
  onFollowUpdated,
}: BlogSidebarProps) {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [followLoadingId, setFollowLoadingId] = useState<number | null>(null);

  async function handleFollow(writerId: number) {
    if (!user) {
      openAuthModal('login');
      return;
    }
    setFollowLoadingId(writerId);
    try {
      const res = await api.toggleFollow(writerId);
      onFollowUpdated?.(writerId, res.isFollowing);
    } finally {
      setFollowLoadingId(null);
    }
  }

  return (
    <aside className="space-y-8">
      <div className="rounded-3xl bg-[#14141A] border border-[#D7E2EA]/20 p-6">
        <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          Public Publishing
        </div>
        <h3 className="text-xl font-bold text-white leading-snug mb-2">
          Post Gaming, Editing &amp; General Blogs.
        </h3>
        <p className="text-[#D7E2EA]/70 text-sm font-light leading-relaxed mb-4">
          Embed gameplay clips, pick copyright-free covers, and publish stories to a public URL in one click.
        </p>
        <button
          type="button"
          onClick={() => (user ? navigate('/write') : openAuthModal('register'))}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-white text-xs uppercase tracking-wider font-medium transition cursor-pointer"
          style={{
            background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
            outline: '1.5px solid #FFFFFF',
            outlineOffset: '-2px',
          }}
        >
          Start writing
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div>
        <h3 className="subheading-highlight text-xs mb-3.5">Topics</h3>
        <div className="flex flex-wrap gap-2">
          {tags.map((t) => {
            const active = selectedTag.toLowerCase() === t.name.toLowerCase();
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => onSelectTag(active ? '' : t.name)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                  active
                    ? 'bg-[#D7E2EA] text-[#0C0C0C] border-[#D7E2EA]'
                    : 'bg-white/5 border-white/10 hover:border-white/30 text-[#D7E2EA]'
                }`}
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="subheading-highlight text-xs mb-4">Top Creators</h3>
        <div className="space-y-4">
          {topWriters.map((w) => (
            <div key={w.id} className="flex items-start justify-between gap-3">
              <Link to={`/u/${w.username}`} className="flex items-start gap-3 min-w-0 group">
                <Avatar name={w.name} src={w.avatarUrl} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-semibold text-white group-hover:underline truncate">
                      {w.name}
                    </p>
                    <span className="text-[11px] font-medium text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded">
                      {w.points}p
                    </span>
                  </div>
                  <p className="text-xs text-[#D7E2EA]/60 line-clamp-2 mt-0.5">{w.bio || `@${w.username}`}</p>
                </div>
              </Link>

              {user?.id !== w.id && (
                <button
                  type="button"
                  onClick={() => handleFollow(w.id)}
                  disabled={followLoadingId === w.id}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    w.isFollowing
                      ? 'border-[#D7E2EA] bg-[#D7E2EA] text-[#0C0C0C]'
                      : 'border-white/25 hover:border-[#D7E2EA] text-[#D7E2EA]'
                  }`}
                >
                  {w.isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
