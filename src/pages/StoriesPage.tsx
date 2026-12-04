import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PenSquare, Edit3, Trash2, Globe, Lock, Eye, ExternalLink } from 'lucide-react';
import { api } from '../api';
import type { PostFull, PostSummary } from '../types';
import { BlogNavbar } from '../components/BlogNavbar';
import { PostCard, formatDate } from '../components/PostCard';
import { useAuth } from '../context/AuthContext';

export function StoriesPage() {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as 'drafts' | 'published' | 'bookmarks') || 'drafts';

  const [tab, setTab] = useState<'drafts' | 'published' | 'bookmarks'>(initialTab);
  const [myPosts, setMyPosts] = useState<PostFull[]>([]);
  const [bookmarks, setBookmarks] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'bookmarks' || paramTab === 'published' || paramTab === 'drafts') {
      setTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([api.getMyStories(), api.getBookmarks()])
      .then(([mineRes, bmRes]) => {
        setMyPosts(mineRes.posts);
        setBookmarks(bmRes.posts);
      })
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  function switchTab(next: 'drafts' | 'published' | 'bookmarks') {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  }

  async function handleTogglePublish(post: PostFull) {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    const res = await api.updatePost(post.id, { status: nextStatus });
    setMyPosts((prev) => prev.map((p) => (p.id === post.id ? res.post : p)));
  }

  async function handleDelete(id: number) {
    if (!window.confirm('Delete this story permanently?')) return;
    await api.deletePost(id);
    setMyPosts((prev) => prev.filter((p) => p.id !== id));
  }

  const drafts = myPosts.filter((p) => p.status === 'draft');
  const published = myPosts.filter((p) => p.status === 'published');

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
      <BlogNavbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">Your Stories</h1>
          <Link
            to="/write"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-white text-xs uppercase tracking-wider font-medium transition"
            style={{
              background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
              outline: '1.5px solid #FFFFFF',
              outlineOffset: '-2px',
            }}
          >
            <PenSquare className="w-4 h-4" />
            Write a blog
          </Link>
        </div>

        {!user && !authLoading ? (
          <div className="bg-[#14141A] rounded-3xl border border-white/15 p-10 text-center">
            <p className="text-2xl font-bold text-white mb-2">Sign in to manage your blogs</p>
            <p className="text-sm text-[#D7E2EA]/65 mb-6">
              Draft articles, publish publicly, and organize your saved reading list.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-6 py-2.5 rounded-full bg-[#D7E2EA] text-[#0C0C0C] text-xs uppercase tracking-wider font-semibold cursor-pointer"
            >
              Sign in
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-7 border-b border-white/10 mb-6">
              <button
                type="button"
                onClick={() => switchTab('drafts')}
                className={`pb-3 text-sm font-medium border-b-2 transition cursor-pointer ${
                  tab === 'drafts' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
                }`}
              >
                Drafts ({drafts.length})
              </button>
              <button
                type="button"
                onClick={() => switchTab('published')}
                className={`pb-3 text-sm font-medium border-b-2 transition cursor-pointer ${
                  tab === 'published' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
                }`}
              >
                Published ({published.length})
              </button>
              <button
                type="button"
                onClick={() => switchTab('bookmarks')}
                className={`pb-3 text-sm font-medium border-b-2 transition cursor-pointer ${
                  tab === 'bookmarks' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
                }`}
              >
                Saved ({bookmarks.length})
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#D7E2EA]/50">Loading...</div>
            ) : tab === 'bookmarks' ? (
              bookmarks.length === 0 ? (
                <div className="py-14 text-center bg-[#14141A] rounded-2xl border border-white/10 p-8">
                  <p className="text-[#D7E2EA]/60 text-sm">You haven’t saved any blogs yet.</p>
                </div>
              ) : (
                <div>
                  {bookmarks.map((b) => (
                    <PostCard
                      key={b.id}
                      post={b}
                      onBookmarkChanged={(id, isBm) => {
                        if (!isBm) setBookmarks((prev) => prev.filter((x) => x.id !== id));
                      }}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-4">
                {(tab === 'drafts' ? drafts : published).length === 0 ? (
                  <div className="py-14 text-center bg-[#14141A] rounded-2xl border border-white/10 p-8">
                    <p className="text-[#D7E2EA]/60 text-sm mb-4">
                      {tab === 'drafts' ? 'No drafts yet.' : 'You haven’t published any public blogs yet.'}
                    </p>
                    <Link
                      to="/write"
                      className="inline-flex px-4 py-2 rounded-full bg-white text-[#0C0C0C] text-xs font-semibold"
                    >
                      Start writing
                    </Link>
                  </div>
                ) : (
                  (tab === 'drafts' ? drafts : published).map((post) => (
                    <div
                      key={post.id}
                      className="bg-[#14141A] rounded-2xl border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {post.status === 'published' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                              <Globe className="w-3 h-3" />
                              {post.visibility === 'public' ? 'Public' : 'Unlisted'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D7E2EA]/70 bg-white/10 px-2 py-0.5 rounded-full">
                              <Lock className="w-3 h-3" />
                              Draft
                            </span>
                          )}
                          <span className="text-xs text-[#D7E2EA]/45">
                            Updated {formatDate(post.updatedAt)} · {post.readTimeMinutes} min read
                          </span>
                        </div>
                        <Link
                          to={post.status === 'published' ? `/post/${post.slug}` : `/edit/${post.id}`}
                          className="font-bold text-lg text-white hover:underline block truncate"
                        >
                          {post.title}
                        </Link>
                        {post.excerpt && (
                          <p className="text-sm text-[#D7E2EA]/60 line-clamp-1 mt-0.5">{post.excerpt}</p>
                        )}
                        {post.status === 'published' && (
                          <div className="flex items-center gap-4 mt-2 text-xs text-[#D7E2EA]/50">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" /> {post.views} views
                            </span>
                            <span>{post.clapsCount} kudos</span>
                            <span>{post.commentsCount} responses</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {post.status === 'published' && (
                          <Link
                            to={`/post/${post.slug}`}
                            className="p-2 rounded-full border border-white/15 hover:border-white text-[#D7E2EA]"
                            title="View public post"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        )}
                        <Link
                          to={`/edit/${post.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/25 hover:border-white text-xs font-medium text-white"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(post)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                            post.status === 'published'
                              ? 'bg-white/10 hover:bg-white/20 text-[#D7E2EA]'
                              : 'bg-[#D7E2EA] hover:bg-white text-[#0C0C0C]'
                          }`}
                        >
                          {post.status === 'published' ? 'Move to Draft' : 'Publish Publicly'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(post.id)}
                          className="p-2 rounded-full text-[#D7E2EA]/40 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          title="Delete story"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
