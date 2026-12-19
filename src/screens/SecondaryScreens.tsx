import React, { useEffect, useState } from 'react';
import { DrawingDocument, createInfiniteZoomDemoDocument } from '../engine/document';
import {
  AppSettings,
  CanvasPaperTheme,
  SavedProjectMeta,
  deleteProjectFromLibrary,
  loadSavedProjects,
} from '../engine/storage';
import {
  IconDelete,
  IconGuide,
  IconHome,
  IconNew,
  IconSettings,
  IconSparkle,
  IconStudio,
} from '../components/AtelierIcons';

interface ShellProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onBack: () => void;
  children: React.ReactNode;
}

const AtelierPageShell: React.FC<ShellProps> = ({ title, subtitle, icon, onBack, children }) => (
  <main className="relative w-full h-full overflow-y-auto bg-[#0D0C0B] p-4 sm:p-8 flex justify-center">
    <div
      aria-hidden="true"
      className="fixed inset-0 bg-cover bg-center bg-no-repeat opacity-90"
      style={{ backgroundImage: "url('/assets/studio_impasto_backdrop.webp')" }}
    />
    <div
      aria-hidden="true"
      className="fixed inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/65 pointer-events-none"
    />

    <div className="relative z-10 w-full max-w-4xl flex flex-col gap-5 my-auto py-4">
      <header className="atelier-enamel rounded-2xl px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl atelier-well flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-[#F3CF7A] leading-tight truncate">{title}</h1>
            <p className="text-xs text-[#C7BBA6] truncate">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="atelier-sculpted-pill rounded-xl px-4 py-2 text-xs font-semibold text-[#F3E7D2] hover:brightness-110 transition flex items-center gap-1.5 shrink-0"
        >
          <IconHome size={15} color="#4EDCE6" />
          <span>Back</span>
        </button>
      </header>

      <div className="atelier-frosted-card rounded-2xl p-5 sm:p-6">{children}</div>
    </div>
  </main>
);

interface ProjectLibraryScreenProps {
  onOpenProject: (doc: DrawingDocument, projectId?: string) => void;
  onStartNew: () => void;
  onBack: () => void;
}

export const ProjectLibraryScreen: React.FC<ProjectLibraryScreenProps> = ({
  onOpenProject,
  onStartNew,
  onBack,
}) => {
  const [projects, setProjects] = useState<SavedProjectMeta[]>(() => loadSavedProjects());
  const [query, setQuery] = useState('');

  const filtered = projects.filter((p) =>
    p.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <AtelierPageShell
      title="Your studio"
      subtitle="Saved infinite-zoom artworks and multi-level templates"
      icon={<IconStudio size={20} color="#4EDCE6" />}
      onBack={onBack}
    >
      <div data-testid="project-library-screen" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="search"
            aria-label="Search saved projects"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search artworks..."
            className="flex-1 min-w-[200px] bg-[#0A2126]/90 text-sm text-[#F3E7D2] px-3.5 py-2.5 rounded-xl border border-[#D9A441]/45 focus:outline-none focus:border-[#4EDCE6]"
          />
          <button
            type="button"
            onClick={onStartNew}
            className="atelier-active-copper rounded-xl px-4 py-2.5 text-xs font-semibold text-[#FCE4A6] flex items-center gap-1.5"
          >
            <IconNew size={16} color="#FCE4A6" />
            <span>New Canvas</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Built-in Orbital Cosmos Infinite-Zoom Demo Card */}
          <article className="atelier-enamel rounded-2xl overflow-hidden flex flex-col">
            <div className="h-36 bg-gradient-to-br from-[#0E2D33] via-[#16424A] to-[#0A2126] relative flex items-center justify-center p-4">
              <img
                src="/assets/zoomart_hero_nebula.webp"
                alt="Orbital Cosmos Demo"
                className="h-28 w-auto object-contain"
              />
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#C8652B] text-[10px] font-bold text-[#FCE4A6]">
                10,000× Demo
              </span>
            </div>
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#F3CF7A]">Orbital Cosmos (Demo)</h2>
                <p className="text-[11px] text-[#C7BBA6] mt-0.5">
                  3 nested zoom levels · 3 flight bookmarks · Solar orb, Golden Mandala & Infinity Emblem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenProject(createInfiniteZoomDemoDocument())}
                className="w-full py-2 rounded-lg atelier-sculpted-pill text-xs font-semibold text-[#4EDCE6] flex items-center justify-center gap-1.5"
              >
                <IconSparkle size={14} color="#4EDCE6" />
                <span>Open Demo</span>
              </button>
            </div>
          </article>

          {filtered.map((proj) => (
            <article key={proj.id} className="atelier-enamel rounded-2xl overflow-hidden flex flex-col">
              <div className="h-36 bg-[#0A2126] relative overflow-hidden">
                {proj.thumbnailDataUrl ? (
                  <img
                    src={proj.thumbnailDataUrl}
                    alt={proj.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#C7BBA6]">
                    No preview
                  </div>
                )}
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-[#F3E7D2] truncate">{proj.title}</h2>
                  <p className="text-[11px] text-[#C7BBA6]">
                    {proj.layerCount} layers · {proj.strokeCount} marks · {proj.levelCount} zoom{' '}
                    {proj.levelCount === 1 ? 'level' : 'levels'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProject(DrawingDocument.deserialize(proj.document), proj.id)
                    }
                    className="flex-1 py-2 rounded-lg atelier-sculpted-pill text-xs font-semibold text-[#F3CF7A]"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${proj.title}`}
                    onClick={() => setProjects(deleteProjectFromLibrary(proj.id))}
                    className="p-2 rounded-lg atelier-well hover:bg-[#8F3D18]/60"
                  >
                    <IconDelete size={15} color="#F09446" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 && projects.length > 0 && (
          <p className="text-center text-xs text-[#C7BBA6] py-4">
            No saved projects match &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </AtelierPageShell>
  );
};

interface SettingsScreenProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ settings, onChange, onBack }) => {
  const patch = (partial: Partial<AppSettings>) => onChange({ ...settings, ...partial });

  return (
    <AtelierPageShell
      title="Settings"
      subtitle="Workspace ergonomics, canvas surface, and infinite-zoom preferences"
      icon={<IconSettings size={20} color="#4EDCE6" />}
      onBack={onBack}
    >
      <div data-testid="settings-screen" className="flex flex-col gap-4">
        <div className="atelier-well rounded-xl p-4 flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F3CF7A]">Canvas Paper Surface</h2>
            <p className="text-xs text-[#C7BBA6]">
              Choose the default drawing ground behind your artwork layers.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['white', 'Studio White', '#FFFFFF'],
                ['parchment', 'Atelier Parchment', '#F5EFE4'],
                ['obsidian', 'Matte Obsidian', '#121110'],
              ] as Array<[CanvasPaperTheme, string, string]>
            ).map(([id, label, swatch]) => (
              <button
                key={id}
                type="button"
                onClick={() => patch({ canvasTheme: id })}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition ${
                  settings.canvasTheme === id
                    ? 'atelier-active-copper text-[#FCE4A6]'
                    : 'bg-[#0A2126]/80 border-[#D9A441]/30 text-[#F3E7D2]'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-full border border-[#D9A441]"
                  style={{ backgroundColor: swatch }}
                />
                <span className="text-xs font-medium">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <SettingToggle
          title="Left-Handed Corner Lagoon (Mirror to Bottom-Right)"
          description="Mirrors the quarter-circle Lagoon radial menu to the bottom-right corner."
          checked={settings.lagoonMirrored}
          onChange={(v) => patch({ lagoonMirrored: v })}
        />

        <SettingToggle
          title="Scale-Adaptive Architectural Grid"
          description="Displays a subtle infinite-zoom reference grid that subdivides as you zoom deeper."
          checked={settings.showSubtleGrid}
          onChange={(v) => patch({ showSubtleGrid: v })}
        />

        <SettingToggle
          title="Automatic Session Autosave"
          description="Keeps your active canvas continuously saved in browser storage for instant resume."
          checked={settings.autosaveEnabled}
          onChange={(v) => patch({ autosaveEnabled: v })}
        />

        <SettingToggle
          title="Reduce Motion"
          description="Minimizes decorative transitions and parallax effects."
          checked={settings.reduceMotion}
          onChange={(v) => patch({ reduceMotion: v })}
        />
      </div>
    </AtelierPageShell>
  );
};

interface SettingToggleProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

const SettingToggle: React.FC<SettingToggleProps> = ({ title, description, checked, onChange }) => (
  <label className="atelier-well rounded-xl p-4 flex items-center justify-between gap-4 cursor-pointer">
    <div>
      <div className="text-sm font-medium text-[#F3E7D2]">{title}</div>
      <div className="text-xs text-[#C7BBA6] mt-0.5">{description}</div>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="accent-[#C8652B] w-5 h-5 shrink-0"
    />
  </label>
);

interface UserGuideScreenProps {
  onBack: () => void;
}

export const UserGuideScreen: React.FC<UserGuideScreenProps> = ({ onBack }) => {
  const [markdown, setMarkdown] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/assets/USER_GUIDE.md')
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('Failed'))))
      .then((text) => {
        setMarkdown(text);
        setLoading(false);
      })
      .catch(() => {
        setMarkdown('# ZoomArt User Guide\n\nPinch or scroll to zoom infinitely across nested levels.');
        setLoading(false);
      });
  }, []);

  const blocks = markdown.split(/\n{2,}/);

  return (
    <AtelierPageShell
      title="User Guide"
      subtitle="Drawing, Lagoon & Brush Puck gestures, Custom Brush Studio, Guides, Layers & Zoom Pins"
      icon={<IconGuide size={20} color="#4EDCE6" />}
      onBack={onBack}
    >
      <div
        data-testid="user-guide-screen"
        className="atelier-scroll max-h-[68vh] overflow-y-auto pr-2 flex flex-col gap-3.5 text-sm leading-relaxed text-[#F3E7D2]"
      >
        {loading ? (
          <p className="text-xs text-[#C7BBA6]">Loading offline ZoomArt User Guide...</p>
        ) : (
          blocks.map((block, i) => {
            const trimmed = block.trim();
            if (!trimmed) return null;
            if (trimmed.startsWith('# ')) {
              return (
                <h2 key={i} className="text-xl font-bold text-[#FCE4A6] border-b border-[#D9A441]/30 pb-2">
                  {trimmed.slice(2)}
                </h2>
              );
            }
            if (trimmed.startsWith('## ')) {
              return (
                <h3 key={i} className="text-base font-semibold text-[#F3CF7A] pt-2">
                  {trimmed.slice(3)}
                </h3>
              );
            }
            if (trimmed.startsWith('### ')) {
              return (
                <h4 key={i} className="text-sm font-semibold text-[#4EDCE6] pt-1">
                  {trimmed.slice(4)}
                </h4>
              );
            }
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
              const items = trimmed.split('\n').filter((l) => l.trim().startsWith('- ') || l.trim().startsWith('* '));
              return (
                <ul key={i} className="list-disc pl-5 flex flex-col gap-1 text-[13px] text-[#E6DCCB]">
                  {items.map((item, j) => (
                    <li key={j}>{item.replace(/^[-*]\s+/, '').replace(/\*\*/g, '')}</li>
                  ))}
                </ul>
              );
            }
            return (
              <p key={i} className="text-[13px] text-[#E6DCCB]">
                {trimmed.replace(/\*\*/g, '')}
              </p>
            );
          })
        )}
      </div>
    </AtelierPageShell>
  );
};
