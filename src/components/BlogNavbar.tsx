import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, PenSquare, BookOpen, LogOut, User as UserIcon, Sparkles, Bookmark, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { BrandIcon } from './BrandIcon';

interface BlogNavbarProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export function BlogNavbar({ searchQuery = '', onSearchChange }: BlogNavbarProps) {
  const { user, openAuthModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (onSearchChange) {
      onSearchChange(localSearch);
    } else {
      navigate(`/blogs?q=${encodeURIComponent(localSearch.trim())}`);
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-[#0C0C0C]/90 backdrop-blur-md border-b border-[#D7E2EA]/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#D7E2EA]/70 hover:text-white transition shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Portfolio</span>
          </Link>

          <Link to="/blogs" className="flex items-center gap-2.5 shrink-0">
            <BrandIcon className="w-8 h-8" />
            <span className="hero-heading text-xl sm:text-2xl font-black uppercase tracking-tight">
              Pendublogs
            </span>
            <span className="hidden md:inline-block text-[10px] uppercase tracking-widest font-medium text-[#BBCCD7]/80 border border-[#D7E2EA]/20 rounded px-1.5 py-0.5">
              Gaming · Editing · General
            </span>
          </Link>

          {location.pathname !== '/write' && !location.pathname.startsWith('/edit/') && (
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative w-full max-w-xs">
              <Search className="w-4 h-4 text-[#D7E2EA]/40 absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  if (onSearchChange) onSearchChange(e.target.value);
                }}
                placeholder="Search blogs, topics, creators..."
                className="w-full bg-white/5 hover:bg-white/10 focus:bg-[#14141A] border border-white/10 focus:border-[#D7E2EA]/40 rounded-full pl-10 pr-4 py-1.5 text-sm text-white placeholder:text-[#D7E2EA]/40 outline-none transition"
              />
            </form>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => (user ? navigate('/write') : openAuthModal('login'))}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs uppercase tracking-wider font-medium text-white transition cursor-pointer"
            style={{
              background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
              outline: '1.5px solid #FFFFFF',
              outlineOffset: '-2px',
            }}
          >
            <PenSquare className="w-3.5 h-3.5" />
            <span>Write</span>
          </button>

          {user ? (
            <div className="relative flex items-center gap-3" ref={menuRef}>
              <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{user.points} pts</span>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded-full p-0.5 hover:ring-2 hover:ring-[#D7E2EA]/40 transition cursor-pointer"
                aria-label="Open account menu"
              >
                <Avatar name={user.name} src={user.avatarUrl} size="md" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-64 bg-[#14141A] rounded-2xl shadow-2xl border border-[#D7E2EA]/20 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-white/10">
                    <p className="font-semibold text-sm text-white truncate">{user.name}</p>
                    <p className="text-xs text-[#D7E2EA]/60 truncate">@{user.username}</p>
                  </div>
                  <Link
                    to={`/u/${user.username}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#D7E2EA] hover:bg-white/5"
                  >
                    <UserIcon className="w-4 h-4 text-[#BBCCD7]" />
                    Public Profile
                  </Link>
                  <Link
                    to="/me/stories"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#D7E2EA] hover:bg-white/5"
                  >
                    <BookOpen className="w-4 h-4 text-[#BBCCD7]" />
                    My Stories &amp; Drafts
                  </Link>
                  <Link
                    to="/me/stories?tab=bookmarks"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#D7E2EA] hover:bg-white/5"
                  >
                    <Bookmark className="w-4 h-4 text-[#BBCCD7]" />
                    Saved Reading List
                  </Link>
                  <div className="border-t border-white/10 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await logout();
                        navigate('/blogs');
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-400 hover:bg-rose-500/10 text-left cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="px-3.5 py-1.5 text-xs uppercase tracking-wider font-medium text-[#D7E2EA] hover:text-white transition cursor-pointer"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="px-4 py-1.5 rounded-full text-xs uppercase tracking-wider font-medium border border-[#D7E2EA] text-[#D7E2EA] hover:bg-[#D7E2EA]/10 transition cursor-pointer"
              >
                Join
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
