import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, MessageCircle, Sparkles } from 'lucide-react';
import type { PostSummary } from '../types';
import { Avatar } from './Avatar';
import { KudosIcon } from './KudosIcon';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

interface PostCardProps {
  post: PostSummary;
  onTagClick?: (tag: string) => void;
  onBookmarkChanged?: (postId: number, isBookmarked: boolean) => void;
}

export function formatDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function PostCard({ post, onTagClick, onBookmarkChanged }: PostCardProps) {
  const { user, openAuthModal } = useAuth();
  const [bookmarked, setBookmarked] = useState(post.isBookmarked);
  const [imgError, setImgError] = useState(false);

  async function handleBookmark(e: React.MouseEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      const res = await api.toggleBookmark(post.id);
      setBookmarked(res.isBookmarked);
      onBookmarkChanged?.(post.id, res.isBookmarked);
    } catch {
      // ignore
    }
  }

  return (
    <article className="py-7 border-b border-white/10 first:pt-2 group">
      <div className="flex items-center gap-2.5 mb-2.5 text-sm">
        <Link to={`/u/${post.author.username}`} className="flex items-center gap-2 hover:underline">
          <Avatar name={post.author.name} src={post.author.avatarUrl} size="sm" />
          <span className="font-medium text-white">{post.author.name}</span>
        </Link>
        <span className="text-white/25">·</span>
        <span className="text-[#D7E2EA]/55 text-xs">{formatDate(post.publishedAt || post.createdAt)}</span>
        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-300 bg-amber-500/15 border border-amber-400/25 rounded-full px-2 py-0.5 ml-auto">
          <Sparkles className="w-3 h-3" />
          {post.author.points} pts
        </span>
      </div>

      <div className="flex items-start justify-between gap-6">
        <div className="flex-1 min-w-0">
          <Link to={`/post/${post.slug}`} className="block">
            <h2 className="text-xl sm:text-[22px] font-bold tracking-tight text-white group-hover:text-[#BBCCD7] leading-snug mb-1.5 transition-colors">
              {post.title}
            </h2>
            <p className="text-[#D7E2EA]/70 text-[15px] font-light leading-relaxed line-clamp-2">
              {post.excerpt}
            </p>
          </Link>

          <div className="flex items-center justify-between gap-3 mt-4">
            <div className="flex items-center flex-wrap gap-2.5 text-xs text-[#D7E2EA]/60">
              {post.tags[0] && (
                <button
                  type="button"
                  onClick={() => onTagClick?.(post.tags[0])}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#D7E2EA] font-medium transition cursor-pointer"
                >
                  {post.tags[0]}
                </button>
              )}
              <span>{post.readTimeMinutes} min read</span>
              <span className="inline-flex items-center gap-1" title="Kudos">
                <KudosIcon className="w-3.5 h-3.5" filled={post.userClaps > 0} />
                {post.clapsCount}
              </span>
              <Link
                to={`/post/${post.slug}#comments`}
                className="inline-flex items-center gap-1 hover:text-white"
                title="Responses"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {post.commentsCount}
              </Link>
            </div>

            <button
              type="button"
              onClick={handleBookmark}
              title={bookmarked ? 'Remove from reading list' : 'Save story'}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                bookmarked
                  ? 'text-pink-400 bg-pink-500/15'
                  : 'text-[#D7E2EA]/40 hover:text-white hover:bg-white/10'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        {post.coverImage && !imgError && (
          <Link to={`/post/${post.slug}`} className="shrink-0">
            <img
              src={post.coverImage}
              alt={post.title}
              onError={() => setImgError(true)}
              className="w-24 h-20 sm:w-36 sm:h-24 object-cover rounded-xl border border-white/10"
            />
          </Link>
        )}
      </div>
    </article>
  );
}
