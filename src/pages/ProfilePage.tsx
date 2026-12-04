import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Sparkles, Edit3, Check } from 'lucide-react';
import { api } from '../api';
import type { PostSummary, User } from '../types';
import { BlogNavbar } from '../components/BlogNavbar';
import { Avatar } from '../components/Avatar';
import { PostCard } from '../components/PostCard';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user, setUser, openAuthModal } = useAuth();

  const [profile, setProfile] = useState<User | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    api
      .getUserProfile(username)
      .then((res) => {
        setProfile(res.profile);
        setPosts(res.posts);
        setEditName(res.profile.name);
        setEditBio(res.profile.bio);
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [username]);

  async function handleFollow() {
    if (!profile) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await api.toggleFollow(profile.id);
    setProfile({
      ...profile,
      isFollowing: res.isFollowing,
      followersCount: res.followersCount,
    });
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await api.updateProfile({ name: editName, bio: editBio });
    setUser(res.user);
    setProfile((prev) => (prev ? { ...prev, name: res.user.name, bio: res.user.bio } : prev));
    setEditing(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
        <BlogNavbar />
        <div className="max-w-3xl mx-auto px-4 py-16 text-center text-[#D7E2EA]/55">Loading profile...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
        <BlogNavbar />
        <div className="max-w-xl mx-auto px-4 py-24 text-center">
          <h1 className="text-3xl font-bold text-white mb-2">Creator not found</h1>
          <p className="text-[#D7E2EA]/55 text-sm">No creator exists with username @{username}.</p>
        </div>
      </div>
    );
  }

  const isOwn = user?.id === profile.id;

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-[#D7E2EA]">
      <BlogNavbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-[#14141A] rounded-3xl border border-white/15 p-7 mb-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-5">
              <Avatar name={profile.name} src={profile.avatarUrl} size="xl" />
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-3xl font-bold text-white">{profile.name}</h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    {profile.points} pts
                  </span>
                </div>
                <p className="text-sm text-[#D7E2EA]/55 mt-0.5">@{profile.username}</p>
                {profile.bio && <p className="text-sm text-[#D7E2EA]/80 mt-3 max-w-xl leading-relaxed">{profile.bio}</p>}
                <div className="flex items-center gap-4 text-xs text-[#D7E2EA]/55 mt-3">
                  <span>
                    <strong className="text-white">{profile.followersCount ?? 0}</strong> Followers
                  </span>
                  <span>
                    <strong className="text-white">{profile.followingCount ?? 0}</strong> Following
                  </span>
                  <span>
                    <strong className="text-white">{posts.length}</strong> Public Blogs
                  </span>
                </div>
              </div>
            </div>

            {isOwn ? (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/25 hover:border-white text-xs font-semibold text-white self-start cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFollow}
                className={`px-6 py-2 rounded-full text-xs uppercase tracking-wider font-semibold transition self-start cursor-pointer ${
                  profile.isFollowing
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'bg-[#D7E2EA] text-[#0C0C0C] hover:bg-white'
                }`}
              >
                {profile.isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>

          {editing && (
            <form onSubmit={handleSaveProfile} className="mt-6 pt-6 border-t border-white/10 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#D7E2EA]/70 mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0C0C0C] border border-white/20 text-sm text-white outline-none focus:border-[#B600A8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#D7E2EA]/70 mb-1">Bio</label>
                  <input
                    type="text"
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0C0C0C] border border-white/20 text-sm text-white outline-none focus:border-[#B600A8]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3.5 py-1.5 rounded-full text-xs text-[#D7E2EA]/65 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-white text-[#0C0C0C] text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Save changes
                </button>
              </div>
            </form>
          )}
        </div>

        <h2 className="subheading-highlight text-xs mb-5">
          Published Blogs by {profile.name}
        </h2>
        {posts.length === 0 ? (
          <div className="bg-[#14141A] rounded-2xl border border-white/10 p-10 text-center text-sm text-[#D7E2EA]/55">
            No public blogs published yet.
          </div>
        ) : (
          <div>
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
