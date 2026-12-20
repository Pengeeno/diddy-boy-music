import {
  Disc3,
  Home,
  Image as ImageIcon,
  Library,
  ListMusic,
  LogIn,
  LogOut,
  Menu,
  Mic2,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useMusic } from '../context/MusicContext';
import type { AppRoute } from '../types/music';
import { MediaImage } from './MediaImage';
import { PWAInstallButton } from './PWAInstallButton';

export function Sidebar() {
  const { route, navigate, artists, user, isAdmin, openAuthModal, signOutUser } = useMusic();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (next: AppRoute) => {
    navigate(next);
    setMobileOpen(false);
  };

  const navButtonClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
        : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.04]'
    }`;

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Wordmark */}
      <div className="px-5 pt-6 pb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => go({ view: 'home' })}
          className="flex items-center gap-2.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
        >
          <span
            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
            style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
          >
            <Disc3 className="w-4 h-4" strokeWidth={2.2} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#F4F3EF] whitespace-nowrap">
            diddyboy music
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 space-y-6 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => go({ view: 'home' })}
            className={navButtonClass(route.view === 'home')}
          >
            <Home
              className="w-4 h-4 shrink-0"
              style={route.view === 'home' ? { color: 'var(--accent)' } : undefined}
            />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => go({ view: 'music' })}
            className={navButtonClass(route.view === 'music' || route.view === 'release')}
          >
            <Disc3
              className="w-4 h-4 shrink-0"
              style={
                route.view === 'music' || route.view === 'release'
                  ? { color: 'var(--accent)' }
                  : undefined
              }
            />
            <span>Music</span>
          </button>
          <button
            type="button"
            onClick={() => go({ view: 'library' })}
            className={navButtonClass(route.view === 'library')}
          >
            <Library
              className="w-4 h-4 shrink-0"
              style={route.view === 'library' ? { color: 'var(--accent)' } : undefined}
            />
            <span>Library</span>
          </button>
        </div>

        {/* Uploaded Artists Section */}
        {artists.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 pb-1.5 text-xs font-medium text-[#71717A]">Artists</p>
            {artists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => go({ view: 'artist', artistId: artist.id })}
                className={navButtonClass(
                  route.view === 'artist' && route.artistId === artist.id,
                )}
              >
                <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 bg-white/10 flex items-center justify-center">
                  {artist.avatarUrl ? (
                    <MediaImage
                      src={artist.avatarUrl}
                      alt={artist.name}
                      accentColor={artist.accentColor}
                    />
                  ) : (
                    <Mic2 className="w-3 h-3 text-[#A1A1AA]" />
                  )}
                </div>
                <span className="truncate">{artist.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Archive & Tools */}
        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-xs font-medium text-[#71717A]">Collection</p>
          <button
            type="button"
            onClick={() => go({ view: 'artwork' })}
            className={navButtonClass(route.view === 'artwork')}
          >
            <ImageIcon
              className="w-4 h-4 shrink-0"
              style={route.view === 'artwork' ? { color: 'var(--accent)' } : undefined}
            />
            <span>Artwork</span>
          </button>
          <button
            type="button"
            onClick={() => go({ view: 'playlists' })}
            className={navButtonClass(route.view === 'playlists')}
          >
            <ListMusic
              className="w-4 h-4 shrink-0"
              style={route.view === 'playlists' ? { color: 'var(--accent)' } : undefined}
            />
            <span>Playlists</span>
          </button>
          <button
            type="button"
            onClick={() => go({ view: 'admin' })}
            className={navButtonClass(route.view === 'admin')}
          >
            <Upload
              className="w-4 h-4 shrink-0"
              style={route.view === 'admin' ? { color: 'var(--accent)' } : undefined}
            />
            <span>Upload & Manage</span>
          </button>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-white/[0.06] space-y-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <PWAInstallButton />
        {user ? (
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white/[0.03]">
            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-white/10">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#F4F3EF]">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#F4F3EF] truncate">
                {user.displayName || 'Creator'}
              </p>
              <p className="text-[11px] text-[#71717A] truncate">
                {isAdmin ? 'Admin · Cloud synced' : 'Signed in'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAuthModal('signin');
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAuthModal('signup');
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              <span>Sign up</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <header className="lg:hidden sticky top-0 z-30 h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-4 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.06] flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 -ml-2 rounded-lg text-[#F4F3EF] hover:bg-white/5"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => go({ view: 'home' })}
          className="font-display text-base font-bold tracking-tight text-[#F4F3EF] whitespace-nowrap"
        >
          diddyboy music
        </button>
        <button
          type="button"
          onClick={() => go({ view: 'admin' })}
          className="p-2 -mr-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5"
          aria-label="Upload and manage"
        >
          <Upload className="w-4 h-4" />
        </button>
      </header>

      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-[#0C0C0F] border-r border-white/[0.06] z-30 pb-[84px]">
        {renderNavContent()}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#0C0C0F] border-r border-white/[0.08] h-full z-10 shadow-2xl">
            {renderNavContent()}
          </aside>
        </div>
      )}
    </>
  );
}
