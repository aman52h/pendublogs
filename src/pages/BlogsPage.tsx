import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flame, Clock, Users, MessageSquarePlus, Heart, Trash2, Sparkles, X } from 'lucide-react';
import { api } from '../api';
import type { PostSummary, TagCount, ThreadItem, User } from '../types';
import { BlogNavbar } from '../components/BlogNavbar';
import { PostCard, formatDate } from '../components/PostCard';
import { BlogSidebar } from '../components/BlogSidebar';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

type FeedTab = 'latest' | 'trending' | 'following' | 'threads';

export function BlogsPage() {
  const { user, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialTag = searchParams.get('tag') || '';

  const [tab, setTab] = useState<FeedTab>('latest');
  const [selectedTag, setSelectedTag] = useState(initialTag);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [tags, setTags] = useState<TagCount[]>([]);
  const [topWriters, setTopWriters] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [threadBody, setThreadBody] = useState('');
  const [threadTag, setThreadTag] = useState('Gaming');
  const [postingThread, setPostingThread] = useState(false);

  const loadSidebar = useCallback(async () => {
    try {
      const [tagRes, writerRes] = await Promise.all([api.getTags(), api.getTopWriters()]);
      setTags(tagRes.tags);
      setTopWriters(writerRes.users);
    } catch {
      // ignore
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'threads') {
        const res = await api.getThreads();
        setThreads(res.threads);
      } else {
        const res = await api.getPosts({
          tab,
          tag: selectedTag,
          q: searchQuery,
        });
        setPosts(res.posts);
      }
    } finally {
      setLoading(false);
    }
  }, [tab, selectedTag, searchQuery]);

  useEffect(() => {
    loadSidebar();
  }, [loadSidebar, user]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  function handleSelectTag(nextTag: string) {
    setSelectedTag(nextTag);
    if (tab === 'threads') setTab('latest');
    const next = new URLSearchParams(searchParams);
    if (nextTag) next.set('tag', nextTag);
    else next.delete('tag');
    setSearchParams(next, { replace: true });
  }

  function handleSearchChange(q: string) {
    setSearchQuery(q);
    if (tab === 'threads') setTab('latest');
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!threadBody.trim()) return;
    setPostingThread(true);
    try {
      const res = await api.createThread(threadBody.trim(), threadTag);
      setThreads((prev) => [res.thread, ...prev]);
      setThreadBody('');
    } finally {
      setPostingThread(false);
    }
  }

  async function handleLikeThread(id: number) {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await api.toggleThreadLike(id);
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isLiked: res.isLiked, likesCount: res.likesCount } : t))
    );
  }

  async function handleDeleteThread(id: number) {
    await api.deleteThread(id);
    setThreads((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0C0C0C] text-[#D7E2EA]">
      <BlogNavbar searchQuery={searchQuery} onSearchChange={handleSearchChange} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-12 flex-1">
        <section className="lg:col-span-8 min-w-0">
          <div className="flex items-center gap-6 border-b border-white/10 pb-0 mb-5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('latest')}
              className={`inline-flex items-center gap-1.5 pb-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
                tab === 'latest' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              Latest Blogs
            </button>
            <button
              type="button"
              onClick={() => setTab('trending')}
              className={`inline-flex items-center gap-1.5 pb-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
                tab === 'trending' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              Trending
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setTab('following')}
                className={`inline-flex items-center gap-1.5 pb-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
                  tab === 'following' ? 'border-white text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                Following
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('threads')}
              className={`inline-flex items-center gap-1.5 pb-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
                tab === 'threads' ? 'border-pink-500 text-white' : 'border-transparent text-[#D7E2EA]/55 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Pulse Notes
            </button>
          </div>

          {tab !== 'threads' && (
            <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1">
              {['', 'Gaming', 'Video Editing', 'General'].map((cat) => {
                const active = selectedTag.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat || 'all'}
                    type="button"
                    onClick={() => handleSelectTag(cat)}
                    className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-wider font-medium border transition whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#D7E2EA] text-[#0C0C0C] border-[#D7E2EA]'
                        : 'bg-white/5 border-white/15 text-[#D7E2EA] hover:border-white/40'
                    }`}
                  >
                    {cat || 'All Stories'}
                  </button>
                );
              })}
            </div>
          )}

          {(selectedTag || searchQuery) && tab !== 'threads' && (
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {selectedTag && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-medium">
                  Topic: {selectedTag}
                  <button type="button" onClick={() => handleSelectTag('')} className="hover:text-pink-300 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {searchQuery && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#D7E2EA] text-xs font-medium">
                  Search: “{searchQuery}”
                  <button type="button" onClick={() => handleSearchChange('')} className="hover:text-white cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>
          )}

          {tab === 'threads' ? (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateThread}
                className="bg-[#14141A] rounded-2xl border border-white/15 p-5"
              >
                <div className="flex items-start gap-3">
                  <Avatar name={user?.name || 'Guest'} src={user?.avatarUrl} size="md" />
                  <div className="flex-1">
                    <textarea
                      rows={3}
                      value={threadBody}
                      onChange={(e) => setThreadBody(e.target.value)}
                      maxLength={500}
                      placeholder={
                        user
                          ? 'Share a quick gaming tip, edit trick, or general note...'
                          : 'Sign in to post a quick public Pulse Note (+5 creator points)...'
                      }
                      className="w-full resize-none border-0 outline-none text-[15px] text-white placeholder:text-[#D7E2EA]/40 bg-transparent"
                    />
                    <div className="flex items-center justify-between pt-3 border-t border-white/10 mt-2">
                      <select
                        value={threadTag}
                        onChange={(e) => setThreadTag(e.target.value)}
                        className="text-xs font-medium bg-[#0C0C0C] border border-white/15 text-[#D7E2EA] rounded-full px-3 py-1.5 outline-none"
                      >
                        <option value="Gaming">Gaming</option>
                        <option value="Video Editing">Video Editing</option>
                        <option value="General">General</option>
                        <option value="Setup & Gear">Setup &amp; Gear</option>
                        <option value="Workflow">Workflow</option>
                      </select>
                      <button
                        type="submit"
                        disabled={postingThread}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-white text-xs uppercase tracking-wider font-medium transition disabled:opacity-50 cursor-pointer"
                        style={{
                          background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
                          outline: '1.5px solid #FFFFFF',
                          outlineOffset: '-2px',
                        }}
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        Post Note
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {loading ? (
                <div className="py-12 text-center text-sm text-[#D7E2EA]/50">Loading notes...</div>
              ) : (
                <div className="space-y-4">
                  {threads.map((t) => (
                    <div key={t.id} className="bg-[#14141A] rounded-2xl border border-white/10 p-5">
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.author.name} src={t.author.avatarUrl} size="sm" />
                          <span className="text-sm font-semibold text-white">{t.author.name}</span>
                          <span className="text-xs text-[#D7E2EA]/50">@{t.author.username}</span>
                          <span className="text-white/20">·</span>
                          <span className="text-xs text-[#D7E2EA]/50">{formatDate(t.createdAt)}</span>
                        </div>
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">
                          {t.tag}
                        </span>
                      </div>
                      <p className="text-[15px] text-[#D7E2EA] font-light leading-relaxed whitespace-pre-wrap">{t.body}</p>
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => handleLikeThread(t.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition cursor-pointer ${
                            t.isLiked
                              ? 'bg-rose-500/20 text-rose-400'
                              : 'text-[#D7E2EA]/60 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Heart className="w-3.5 h-3.5" fill={t.isLiked ? 'currentColor' : 'none'} />
                          {t.likesCount}
                        </button>
                        {user?.id === t.author.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteThread(t.id)}
                            className="text-[#D7E2EA]/40 hover:text-rose-400 p-1 cursor-pointer"
                            title="Delete note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-sm text-[#D7E2EA]/50">Loading stories...</div>
          ) : posts.length === 0 ? (
            <div className="py-16 text-center bg-[#14141A] rounded-3xl border border-white/15 p-8">
              <p className="text-xl font-bold text-white mb-2">No matching public blogs yet.</p>
              <p className="text-sm text-[#D7E2EA]/60">
                Try clearing your filter or publish the first blog on this topic!
              </p>
            </div>
          ) : (
            <div>
              {posts.map((post) => (
                <PostCard key={post.id} post={post} onTagClick={handleSelectTag} />
              ))}
            </div>
          )}
        </section>

        <div className="lg:col-span-4 lg:border-l lg:border-white/10 lg:pl-10">
          <div className="sticky top-24">
            <BlogSidebar
              tags={tags}
              selectedTag={selectedTag}
              onSelectTag={handleSelectTag}
              topWriters={topWriters}
              onFollowUpdated={(writerId, isFollowing) => {
                setTopWriters((prev) =>
                  prev.map((w) => (w.id === writerId ? { ...w, isFollowing } : w))
                );
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
