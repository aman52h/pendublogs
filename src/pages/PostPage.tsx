import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  MessageCircle,
  Share2,
  Check,
  Edit3,
  Trash2,
  Sparkles,
  Eye,
} from 'lucide-react';
import { api } from '../api';
import type { CommentItem, PostFull } from '../types';
import { BlogNavbar } from '../components/BlogNavbar';
import { Avatar } from '../components/Avatar';
import { KudosIcon } from '../components/KudosIcon';
import { formatDate } from '../components/PostCard';
import { useAuth } from '../context/AuthContext';

export function PostPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();

  const [post, setPost] = useState<PostFull | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [copied, setCopied] = useState(false);
  const [clapBurstKey, setClapBurstKey] = useState(0);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      if (total <= 0) setReadProgress(0);
      else setReadProgress(Math.min(100, Math.max(0, (el.scrollTop / total) * 100)));
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');
    api
      .getPostBySlug(slug)
      .then((res) => {
        setPost(res.post);
        setComments(res.comments);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Story not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleClap() {
    if (!post) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    setClapBurstKey((k) => k + 1);
    const res = await api.clapPost(post.id, 1);
    setPost({ ...post, clapsCount: res.clapsCount, userClaps: res.userClaps });
  }

  async function handleBookmark() {
    if (!post) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await api.toggleBookmark(post.id);
    setPost({ ...post, isBookmarked: res.isBookmarked });
  }

  async function handleFollow() {
    if (!post) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await api.toggleFollow(post.author.id);
    setPost({
      ...post,
      author: {
        ...post.author,
        isFollowing: res.isFollowing,
        followersCount: res.followersCount,
      },
    });
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!post) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!commentBody.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await api.addComment(post.id, commentBody.trim());
      setComments((prev) => [res.comment, ...prev]);
      setPost({ ...post, commentsCount: post.commentsCount + 1 });
      setCommentBody('');
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    await api.deleteComment(commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    if (post) setPost({ ...post, commentsCount: Math.max(0, post.commentsCount - 1) });
  }

  async function handleDeletePost() {
    if (!post) return;
    if (!window.confirm('Delete this story permanently?')) return;
    await api.deletePost(post.id);
    navigate('/me/stories');
  }

  function handleShare() {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
        <BlogNavbar />
        <div className="max-w-3xl mx-auto px-4 py-16 text-center text-[#D7E2EA]/60">Loading story...</div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
        <BlogNavbar />
        <div className="max-w-xl mx-auto px-4 py-24 text-center">
          <h1 className="text-3xl font-bold text-white mb-3">Story not found</h1>
          <p className="text-[#D7E2EA]/60 mb-6">{error || 'This story may be private or removed.'}</p>
          <Link to="/blogs" className="inline-flex px-5 py-2.5 rounded-full bg-white text-[#0C0C0C] text-sm font-medium">
            Back to Blogs
          </Link>
        </div>
      </div>
    );
  }

  const isAuthor = user?.id === post.authorId;

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
      <div className="fixed top-0 left-0 right-0 h-0.5 z-50 bg-transparent">
        <div
          className="h-full transition-all duration-100"
          style={{
            width: `${readProgress}%`,
            background: 'linear-gradient(90deg, #B600A8, #BE4C00)',
          }}
        />
      </div>

      <BlogNavbar />

      <article className="max-w-[740px] mx-auto px-4 sm:px-6 pt-10 pb-24">
        {post.status === 'draft' && (
          <div className="mb-6 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-medium flex items-center justify-between">
            <span>Previewing your private Draft — not visible on the public feed yet.</span>
            <Link to={`/edit/${post.id}`} className="underline font-semibold">
              Edit &amp; Publish
            </Link>
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {post.tags.map((t) => (
              <Link
                key={t}
                to={`/blogs?tag=${encodeURIComponent(t)}`}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#D7E2EA] text-xs font-medium transition"
              >
                {t}
              </Link>
            ))}
          </div>
        )}

        <h1 className="text-3xl sm:text-[42px] font-black tracking-tight text-white leading-[1.15] mb-3">
          {post.title}
        </h1>
        {post.subtitle && (
          <p className="text-lg sm:text-xl font-medium text-[#FDE68A]/90 border-l-4 border-[#B600A8] pl-4 py-1.5 bg-gradient-to-r from-[#B600A8]/15 to-transparent rounded-r-xl leading-relaxed mb-7">
            {post.subtitle}
          </p>
        )}

        <div className="flex items-center justify-between gap-4 py-4 border-y border-white/10 mb-7">
          <div className="flex items-center gap-3">
            <Link to={`/u/${post.author.username}`}>
              <Avatar name={post.author.name} src={post.author.avatarUrl} size="lg" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <Link to={`/u/${post.author.username}`} className="font-semibold text-white hover:underline text-[15px]">
                  {post.author.name}
                </Link>
                {!isAuthor && (
                  <button
                    type="button"
                    onClick={handleFollow}
                    className={`text-xs font-medium px-3 py-0.5 rounded-full border transition cursor-pointer ${
                      post.author.isFollowing
                        ? 'border-[#D7E2EA] bg-[#D7E2EA] text-[#0C0C0C]'
                        : 'border-pink-500 text-pink-400 hover:bg-pink-500/15'
                    }`}
                  >
                    {post.author.isFollowing ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-[#D7E2EA]/55 mt-0.5">
                <span>{post.readTimeMinutes} min read</span>
                <span>·</span>
                <span>{formatDate(post.publishedAt || post.createdAt)}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {post.views}
                </span>
              </div>
            </div>
          </div>

          {isAuthor && (
            <div className="flex items-center gap-2">
              <Link
                to={`/edit/${post.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 hover:border-white text-xs font-medium text-white"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </Link>
              <button
                type="button"
                onClick={handleDeletePost}
                className="p-1.5 rounded-full text-[#D7E2EA]/50 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                title="Delete story"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {post.coverImage && (
          <figure className="mb-9">
            <img
              src={post.coverImage}
              alt={post.title}
              className="w-full max-h-[460px] object-cover rounded-2xl border border-white/10"
            />
          </figure>
        )}

        <div className="prose-editorial" dangerouslySetInnerHTML={{ __html: post.contentHtml }} />

        <div className="flex items-center justify-between py-4 px-5 mt-12 rounded-2xl bg-[#14141A] border border-white/15">
          <div className="flex items-center gap-5">
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={handleClap}
                title={post.userClaps >= 50 ? 'Max 50 kudos reached' : 'Send kudos'}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-sm font-medium transition cursor-pointer ${
                  post.userClaps > 0
                    ? 'border-pink-500 bg-pink-500/15 text-pink-300'
                    : 'border-white/20 hover:border-white/40 text-[#D7E2EA]'
                }`}
              >
                <KudosIcon className="w-4 h-4" filled={post.userClaps > 0} />
                <span>{post.clapsCount}</span>
              </button>
              {clapBurstKey > 0 && (
                <span
                  key={clapBurstKey}
                  className="animate-clap-float absolute -top-6 left-3 text-xs font-bold text-pink-400 pointer-events-none"
                >
                  +{post.userClaps}
                </span>
              )}
            </div>

            <a href="#comments" className="inline-flex items-center gap-1.5 text-sm text-[#D7E2EA]/75 hover:text-white">
              <MessageCircle className="w-4 h-4" />
              <span>{post.commentsCount}</span>
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBookmark}
              title={post.isBookmarked ? 'Saved' : 'Save story'}
              className={`p-2 rounded-full transition cursor-pointer ${
                post.isBookmarked
                  ? 'text-pink-400 bg-pink-500/15'
                  : 'text-[#D7E2EA]/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={post.isBookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#D7E2EA]/75 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'Link copied' : 'Share'}</span>
            </button>
          </div>
        </div>

        <div className="mt-10 p-6 rounded-3xl bg-[#14141A] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <Link to={`/u/${post.author.username}`}>
              <Avatar name={post.author.name} src={post.author.avatarUrl} size="lg" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <Link to={`/u/${post.author.username}`} className="font-bold text-lg text-white hover:underline">
                  Written by {post.author.name}
                </Link>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" /> {post.author.points} pts
                </span>
              </div>
              <p className="text-sm text-[#D7E2EA]/70 mt-1">{post.author.bio || `Creator (@${post.author.username})`}</p>
              {post.author.followersCount !== undefined && (
                <p className="text-xs text-[#D7E2EA]/50 mt-1.5">{post.author.followersCount} followers</p>
              )}
            </div>
          </div>

          {!isAuthor && (
            <button
              type="button"
              onClick={handleFollow}
              className={`shrink-0 px-5 py-2 rounded-full text-xs uppercase tracking-wider font-medium transition cursor-pointer ${
                post.author.isFollowing
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-[#D7E2EA] text-[#0C0C0C] hover:bg-white'
              }`}
            >
              {post.author.isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        <section id="comments" className="mt-12 pt-8 border-t border-white/10">
          <h3 className="subheading-highlight text-xs mb-5">Responses ({comments.length})</h3>

          <form onSubmit={handleAddComment} className="bg-[#14141A] rounded-2xl border border-white/15 p-4 mb-8">
            <textarea
              rows={3}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={user ? 'What are your thoughts on this post?' : 'Sign in to leave a public response...'}
              className="w-full resize-none outline-none text-sm text-white placeholder:text-[#D7E2EA]/40 bg-transparent"
            />
            <div className="flex justify-end pt-3 border-t border-white/10 mt-2">
              <button
                type="submit"
                disabled={submittingComment}
                className="px-4 py-1.5 rounded-full text-white text-xs uppercase tracking-wider font-medium transition disabled:opacity-50 cursor-pointer"
                style={{
                  background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
                  outline: '1.5px solid #FFFFFF',
                  outlineOffset: '-2px',
                }}
              >
                {submittingComment ? 'Posting...' : 'Respond'}
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <p className="text-sm text-[#D7E2EA]/50 text-center py-6">No responses yet. Start the discussion!</p>
          ) : (
            <div className="space-y-4">
              {comments.map((c) => (
                <div key={c.id} className="bg-[#14141A] rounded-2xl border border-white/10 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <Link to={`/u/${c.user.username}`} className="flex items-center gap-2.5 group">
                      <Avatar name={c.user.name} src={c.user.avatarUrl} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-white group-hover:underline">{c.user.name}</p>
                        <p className="text-[11px] text-[#D7E2EA]/45">{formatDate(c.createdAt)}</p>
                      </div>
                    </Link>
                    {(user?.id === c.user.id || isAuthor) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c.id)}
                        className="text-[#D7E2EA]/40 hover:text-rose-400 p-1 cursor-pointer"
                        title="Delete comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-[#D7E2EA]/85 font-light leading-relaxed whitespace-pre-wrap">{c.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
