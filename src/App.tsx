import React, { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { X, Send, CheckCircle2, Sparkles } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { HeroSection } from './sections/HeroSection';
import { BlogsSection } from './sections/BlogsSection';
import { BlogsPage } from './pages/BlogsPage';
import { WritePage } from './pages/WritePage';
import { PostPage } from './pages/PostPage';
import { StoriesPage } from './pages/StoriesPage';
import { ProfilePage } from './pages/ProfilePage';

function PortfolioLandingPage() {
  const [contactOpen, setContactOpen] = useState(false);
  const [sent, setSent] = useState(false);

  function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setContactOpen(false);
    }, 1600);
  }

  return (
    <div className="bg-[#0C0C0C] min-h-screen text-[#D7E2EA]" style={{ overflowX: 'clip' }}>
      <HeroSection onContactClick={() => setContactOpen(true)} />
      <BlogsSection />

      {contactOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121216] border border-[#D7E2EA]/25 rounded-3xl max-w-md w-full p-7 relative shadow-2xl">
            <button
              type="button"
              onClick={() => setContactOpen(false)}
              className="absolute top-5 right-5 text-[#D7E2EA]/60 hover:text-white cursor-pointer"
              aria-label="Close contact dialog"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#BBCCD7] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#B600A8]" />
              Start a Project
            </div>
            <h3 className="text-2xl font-bold uppercase tracking-tight text-white mb-5">
              Let&rsquo;s Work Together
            </h3>

            {sent ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <p className="text-lg font-medium text-white">Message received!</p>
                <p className="text-sm text-[#D7E2EA]/70">Pendublogs will get back to you shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#D7E2EA]/70 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Alex Morgan"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0C0C0C] border border-[#D7E2EA]/20 text-white placeholder:text-zinc-600 focus:border-[#B600A8] outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#D7E2EA]/70 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="you@studio.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0C0C0C] border border-[#D7E2EA]/20 text-white placeholder:text-zinc-600 focus:border-[#B600A8] outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#D7E2EA]/70 mb-1.5">
                    Project Scope (3D, Motion, Video Editing)
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Tell me about your timeline, creative direction, or goals..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0C0C0C] border border-[#D7E2EA]/20 text-white placeholder:text-zinc-600 focus:border-[#B600A8] outline-none text-sm resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-full text-white font-medium uppercase tracking-widest text-xs flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
                    outline: '2px solid #FFFFFF',
                    outlineOffset: '-3px',
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AuthModal />
        <Routes>
          <Route path="/" element={<PortfolioLandingPage />} />
          <Route path="/blogs" element={<BlogsPage />} />
          <Route path="/write" element={<WritePage />} />
          <Route path="/edit/:id" element={<WritePage />} />
          <Route path="/post/:slug" element={<PostPage />} />
          <Route path="/me/stories" element={<StoriesPage />} />
          <Route path="/u/:username" element={<ProfilePage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
