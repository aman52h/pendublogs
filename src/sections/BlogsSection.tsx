import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, PenSquare, Clock, MessageCircle } from 'lucide-react';
import { api } from '../api';
import type { PostSummary } from '../types';
import { FadeIn } from '../components/FadeIn';
import { KudosIcon } from '../components/KudosIcon';
import { useAuth } from '../context/AuthContext';

export function BlogsSection() {
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [activeCat, setActiveCat] = useState('');
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .getPosts({ tab: 'latest', tag: activeCat })
      .then((res) => setPosts(res.posts.slice(0, 6)))
      .catch(() => setPosts([]));
  }, [activeCat]);

  return (
    <section
      id="blogs"
      className="relative z-20 bg-[#0C0C0C] border-t border-[#D7E2EA]/15 px-5 sm:px-8 md:px-10 py-20 sm:py-28"
    >
      <div className="max-w-6xl mx-auto">
        <FadeIn delay={0} y={40}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <span className="subheading-highlight text-xs sm:text-sm mb-3">
                Gaming · Video Editing · General
              </span>
              <h2
                className="hero-heading font-black uppercase leading-none tracking-tight"
                style={{ fontSize: 'clamp(2.8rem, 9vw, 110px)' }}
              >
                Blogs
              </h2>
            </div>

            <div className="flex items-center flex-wrap gap-3">
              <button
                type="button"
                onClick={() => (user ? navigate('/write') : openAuthModal('login'))}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs uppercase tracking-widest font-medium text-white cursor-pointer"
                style={{
                  background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
                  outline: '2px solid #FFFFFF',
                  outlineOffset: '-3px',
                }}
              >
                <PenSquare className="w-4 h-4" />
                Write a Blog
              </button>
              <Link
                to="/blogs"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-[#D7E2EA] text-[#D7E2EA] hover:bg-[#D7E2EA]/10 text-xs uppercase tracking-widest font-medium transition"
              >
                Explore All Blogs
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </FadeIn>

        {/* Category filter pills */}
        <div className="flex items-center gap-2.5 mb-8 flex-wrap">
          {['', 'Gaming', 'Video Editing', 'General'].map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat || 'all'}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-wider font-medium border transition cursor-pointer ${
                  active
                    ? 'bg-[#D7E2EA] text-[#0C0C0C] border-[#D7E2EA]'
                    : 'bg-transparent text-[#D7E2EA]/80 border-[#D7E2EA]/25 hover:border-[#D7E2EA]/60'
                }`}
              >
                {cat || 'All Topics'}
              </button>
            );
          })}
        </div>

        {/* Latest 3 Blog Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {posts.map((post) => (
            <Link
              key={post.id}
              to={`/post/${post.slug}`}
              className="group rounded-3xl border border-[#D7E2EA]/20 bg-[#121216] hover:border-[#D7E2EA]/60 overflow-hidden flex flex-col transition"
            >
              {post.coverImage && (
                <img
                  src={post.coverImage}
                  alt={post.title}
                  className="w-full h-44 object-cover border-b border-white/10 group-hover:scale-[1.02] transition-transform duration-300"
                />
              )}
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-2 mb-2.5 text-[11px] uppercase tracking-wider text-[#BBCCD7]/70">
                  {post.tags[0] && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#D7E2EA]">
                      {post.tags[0]}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {post.readTimeMinutes}m
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white group-hover:text-[#BBCCD7] leading-snug line-clamp-2 mb-2">
                  {post.title}
                </h3>
                <p className="text-sm font-light text-[#D7E2EA]/65 line-clamp-2 mb-4 flex-1">
                  {post.excerpt}
                </p>
                <div className="flex items-center justify-between text-xs text-[#D7E2EA]/60 pt-3 border-t border-white/10">
                  <span>{post.author.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <KudosIcon className="w-3.5 h-3.5" /> {post.clapsCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5" /> {post.commentsCount}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
