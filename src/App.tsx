import React, { useState } from 'react';
import { DrawingDocument, createInfiniteZoomDemoDocument } from './engine/document';
import {
  AppSettings,
  hasResumableSession,
  loadSessionDocument,
  loadSettings,
  saveSettings,
} from './engine/storage';
import {
  ProjectLibraryScreen,
  SettingsScreen,
  UserGuideScreen,
} from './screens/SecondaryScreens';
import { StudioWorkspace } from './screens/StudioWorkspace';
import { TitleScreen } from './screens/TitleScreen';

type Screen = 'title' | 'canvas' | 'library' | 'settings' | 'guide';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [screen, setScreen] = useState<Screen>(() => (shouldAutostart() ? 'canvas' : 'title'));
  const [activeDoc, setActiveDoc] = useState<DrawingDocument>(() => {
    if (shouldAutostart()) {
      return loadSessionDocument() ?? createInfiniteZoomDemoDocument();
    }
    return new DrawingDocument('Untitled Artwork');
  });
  const [linkedProjectId, setLinkedProjectId] = useState<string | undefined>(undefined);
  const [returnTarget, setReturnTarget] = useState<'title' | 'canvas'>('title');

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const openCanvasWith = (doc: DrawingDocument, projectId?: string) => {
    setActiveDoc(doc);
    setLinkedProjectId(projectId);
    setScreen('canvas');
  };

  if (screen === 'canvas') {
    return (
      <StudioWorkspace
        key={activeDoc.title + (linkedProjectId ?? '')}
        initialDoc={activeDoc}
        linkedProjectId={linkedProjectId}
        settings={settings}
        onOpenHome={() => setScreen('title')}
        onOpenSettings={() => {
          setReturnTarget('canvas');
          setScreen('settings');
        }}
        onOpenLibrary={() => {
          setReturnTarget('canvas');
          setScreen('library');
        }}
      />
    );
  }

  if (screen === 'library') {
    return (
      <ProjectLibraryScreen
        onOpenProject={(doc, id) => openCanvasWith(doc, id)}
        onStartNew={() => openCanvasWith(new DrawingDocument('Untitled Artwork'))}
        onBack={() => setScreen(returnTarget)}
      />
    );
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        onChange={updateSettings}
        onBack={() => setScreen(returnTarget)}
      />
    );
  }

  if (screen === 'guide') {
    return <UserGuideScreen onBack={() => setScreen('title')} />;
  }

  return (
    <TitleScreen
      hasSession={hasResumableSession()}
      onResume={() => {
        const restored = loadSessionDocument();
        openCanvasWith(restored ?? new DrawingDocument('Untitled Artwork'));
      }}
      onStartNew={() => openCanvasWith(new DrawingDocument('Untitled Artwork'))}
      onStartDemo={() => openCanvasWith(createInfiniteZoomDemoDocument())}
      onOpenSettings={() => {
        setReturnTarget('title');
        setScreen('settings');
      }}
      onOpenLibrary={() => {
        setReturnTarget('title');
        setScreen('library');
      }}
      onOpenGuide={() => setScreen('guide')}
    />
  );
};

export default App;
