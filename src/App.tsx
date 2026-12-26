import { ArtworkLightbox } from './components/ArtworkLightbox';
import { AudioEffectsDrawer } from './components/AudioEffectsDrawer';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NowPlayingModal } from './components/NowPlayingModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerBar } from './components/PlayerBar';
import { QueueDrawer } from './components/QueueDrawer';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { MusicProvider, useMusic } from './context/MusicContext';
import { AdminPage } from './pages/AdminPage';
import { ArtistPage } from './pages/ArtistPage';
import { ArtworkPage } from './pages/ArtworkPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { MusicPage } from './pages/MusicPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { ReleasePage } from './pages/ReleasePage';

function AppShell() {
  const { route, catalogLoading } = useMusic();

  const renderPage = () => {
    switch (route.view) {
      case 'home':
        return <HomePage />;
      case 'music':
        return <MusicPage />;
      case 'library':
        return <LibraryPage />;
      case 'artist':
        return <ArtistPage artistId={route.artistId} />;
      case 'release':
        return <ReleasePage releaseId={route.releaseId} initialLyricsTrackId={route.lyricsTrackId} />;
      case 'artwork':
        return <ArtworkPage />;
      case 'playlists':
        return <PlaylistsPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F3EF] relative overflow-x-hidden">
      {/* Dynamic subtle ambient wash driven by active artwork accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          background:
            'radial-gradient(circle at 22% -5%, rgba(var(--accent-rgb), 0.14), transparent 45%), radial-gradient(circle at 88% 12%, rgba(var(--accent-rgb), 0.06), transparent 40%)',
        }}
      />

      <Sidebar />

      <main className="relative z-10 lg:pl-64 min-h-screen pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-[112px]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 lg:pt-8">
          {catalogLoading ? (
            <div className="space-y-8 py-4 animate-pulse" aria-label="Loading catalogue">
              <div className="h-72 rounded-2xl bg-white/[0.04]" />
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-2.5">
                    <div className="aspect-square rounded-xl bg-white/[0.04]" />
                    <div className="h-3.5 w-3/4 rounded bg-white/[0.04]" />
                    <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            renderPage()
          )}
        </div>
      </main>

      <PlayerBar />
      <AudioEffectsDrawer />
      <QueueDrawer />
      <NowPlayingModal />
      <ArtworkLightbox />
      <AuthModal />
      <OfflineIndicator />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MusicProvider>
        <AppShell />
      </MusicProvider>
    </ErrorBoundary>
  );
}
