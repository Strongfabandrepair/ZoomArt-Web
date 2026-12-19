import React, { useState } from 'react';
import {
  IconGuide,
  IconNew,
  IconResume,
  IconSettings,
  IconSparkle,
  IconStudio,
} from '../components/AtelierIcons';

interface TitleScreenProps {
  hasSession: boolean;
  onResume: () => void;
  onStartNew: () => void;
  onStartDemo: () => void;
  onOpenSettings: () => void;
  onOpenLibrary: () => void;
  onOpenGuide: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSession,
  onResume,
  onStartNew,
  onStartDemo,
  onOpenSettings,
  onOpenLibrary,
  onOpenGuide,
}) => {
  const [confirmNew, setConfirmNew] = useState(false);

  const handleStartNewClick = () => {
    if (hasSession) {
      setConfirmNew(true);
    } else {
      onStartNew();
    }
  };

  return (
    <main
      data-testid="title-screen"
      className="relative w-full h-full overflow-y-auto flex items-center justify-center p-4 sm:p-6 bg-[#0D0C0B]"
    >
      {/* Plane 1 (Z = 0): Full-Bleed Matte-Obsidian Impasto Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-cover bg-center bg-no-repeat scale-[1.02]"
        style={{ backgroundImage: "url('/assets/studio_impasto_backdrop.webp')" }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-b from-black/25 via-black/15 to-black/45 pointer-events-none"
      />

      {/* Plane 2 (Z = 10): Frosted Smoked-Glass Center Card */}
      <section className="relative z-10 atelier-frosted-card rounded-[22px] w-full max-w-[448px] px-6 py-7 sm:px-7 sm:py-8 flex flex-col items-center">
        {/* Plane 3 (Z = 14): Floating Stardust-Nebula Infinity-Pencil Emblem */}
        <img
          src="/assets/zoomart_hero_nebula.webp"
          alt="ZoomArt brushed gold and peacock teal infinity pencil emblem"
          className="w-[228px] sm:w-[252px] h-auto object-contain -mt-2 mb-1 drop-shadow-[0_14px_28px_rgba(0,0,0,0.65)] select-none"
          draggable={false}
        />

        {/* Sculpted 3D Brushed-Gold Wordmark */}
        <img
          src="/assets/zoomart_wordmark.webp"
          alt="ZoomArt"
          className="w-[218px] sm:w-[242px] h-auto object-contain mb-1.5 drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] select-none"
          draggable={false}
        />

        <p className="text-[14px] font-light tracking-[0.02em] text-[#D6CBB8] text-center mb-6">
          A little mark. An endless world.
        </p>

        {/* 5 Sleek Frosted-Teal Pill Menu Buttons matching ref_title.JPG */}
        <nav aria-label="Main Menu" className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            disabled={!hasSession}
            onClick={onResume}
            className="atelier-frosted-pill w-full min-h-[50px] rounded-[9px] px-4 py-2.5 flex items-center justify-center relative text-[15px] font-normal text-[#F3E7D2] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span className="absolute left-4 flex items-center">
              <IconResume size={20} color="#4EDCE6" />
            </span>
            <span>Resume Project</span>
          </button>

          <button
            type="button"
            onClick={handleStartNewClick}
            className="atelier-frosted-pill w-full min-h-[50px] rounded-[9px] px-4 py-2.5 flex items-center justify-center relative text-[15px] font-normal text-[#F3E7D2]"
          >
            <span className="absolute left-4 flex items-center">
              <IconNew size={20} color="#4EDCE6" />
            </span>
            <span>Start New</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="atelier-frosted-pill w-full min-h-[50px] rounded-[9px] px-4 py-2.5 flex items-center justify-center relative text-[15px] font-normal text-[#F3E7D2]"
          >
            <span className="absolute left-4 flex items-center">
              <IconSettings size={20} color="#4EDCE6" />
            </span>
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="atelier-frosted-pill w-full min-h-[50px] rounded-[9px] px-4 py-2.5 flex items-center justify-center relative text-[15px] font-normal text-[#F3E7D2]"
          >
            <span className="absolute left-4 flex items-center">
              <IconStudio size={20} color="#4EDCE6" />
            </span>
            <span>Your studio</span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="atelier-frosted-pill w-full min-h-[50px] rounded-[9px] px-4 py-2.5 flex items-center justify-center relative text-[15px] font-normal text-[#F3E7D2]"
          >
            <span className="absolute left-4 flex items-center">
              <IconGuide size={20} color="#4EDCE6" />
            </span>
            <span>User Guide</span>
          </button>
        </nav>

        <button
          type="button"
          onClick={onStartDemo}
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#F3CF7A]/90 hover:text-[#FCE4A6] transition px-3 py-1.5 rounded-lg hover:bg-white/5"
        >
          <IconSparkle size={14} color="#4EDCE6" />
          <span>Explore Infinite-Zoom Demo (10,000×)</span>
        </button>
      </section>

      {/* Non-blocking Confirmation Modal when starting new over existing session */}
      {confirmNew && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Start New Drawing Confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => setConfirmNew(false)}
        >
          <div
            className="atelier-enamel rounded-2xl max-w-sm w-full p-5 flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-[#F3CF7A]">Start a new drawing?</h2>
            <p className="text-xs leading-relaxed text-[#C7BBA6]">
              Starting a fresh canvas will replace the current quick-resume draft. Any artworks you
              saved to Your studio remain safe.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmNew(false)}
                className="px-4 py-2 rounded-lg atelier-well text-xs font-medium text-[#F3E7D2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNew(false);
                  onStartNew();
                }}
                className="px-4 py-2 rounded-lg atelier-active-copper text-xs font-semibold text-[#FCE4A6]"
              >
                Start New
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
