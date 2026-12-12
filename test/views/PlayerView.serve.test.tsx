import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { FeedbackProvider } from '../../components/Feedback';
import { InstanceConfigProvider } from '../../hooks/useInstanceConfig';
import { clearCorpusCache } from '../../services/corpusLoader';
import { GameDefinition, GameHistory } from '../../types';
import PlayerView from '../../views/PlayerView';

// t() renders the raw key with replacements applied, so assertions use the
// serve.* keys as stable markers.
vi.mock('../../hooks/useI18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../hooks/useI18n')>();
  return {
    ...actual,
    useI18n: () => ({
      language: 'en',
      setLanguage: vi.fn(),
      t: (key: string, replacements?: Record<string, string | number>) => {
        if (!replacements) return key;
        return key + Object.values(replacements).map(v => `:${v}`).join('');
      },
    }),
  };
});

const domainPayload = (slug: string, title: string) => ({
  domain: slug,
  title,
  blurb: `Blurb for ${slug}.`,
  locale: 'en',
  entries: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'].map(term => ({
    term,
    gloss: `Gloss for ${term}.`,
    context: `Context for ${term}.`,
    usage: `Use ${term}.`,
    related: [],
  })),
});

function stubFetch(mode: 'serve' | 'author', withCorpus = true) {
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('wordkey.config.json')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ mode }) });
    }
    if (url.includes('corpus/manifest.json') && withCorpus) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ domains: ['payments'] }) });
    }
    if (url.includes('/payments.json') && withCorpus) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(domainPayload('payments', 'Payments & Cashless Living')) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  }) as any;
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  clearCorpusCache();
});

const playerProps = {
  availableGames: [] as GameDefinition[],
  sharedGame: null,
  history: [] as GameHistory[],
  onDeleteGame: vi.fn(),
  onShareGame: vi.fn(),
  onGameEnd: vi.fn(),
  onSaveGameToLibrary: vi.fn(),
};

function renderPlayer(history: GameHistory[] = playerProps.history) {
  return render(
    <InstanceConfigProvider>
      <FeedbackProvider>
        <PlayerView {...playerProps} history={history} />
      </FeedbackProvider>
    </InstanceConfigProvider>,
  );
}

describe('PlayerView serve mode', () => {
  it('renders domain cards derived from the corpus as the home', async () => {
    stubFetch('serve');
    renderPlayer();
    expect(await screen.findByText('Payments & Cashless Living')).toBeInTheDocument();
    expect(screen.getByText('serve.entriesCount:5')).toBeInTheDocument();
    // The v1 library/history chrome is not part of the serve home.
    expect(screen.queryByText('player.tabs.games')).not.toBeInTheDocument();
  });

  it('starts a derived game when a domain card is clicked', async () => {
    stubFetch('serve');
    renderPlayer();
    const card = await screen.findByRole('button', {
      name: 'serve.domainPlay:Payments & Cashless Living',
    });
    card.click();
    // The game board shows the word list; the serve home is gone (the domain
    // title legitimately remains — it becomes the game's theme heading).
    expect(await screen.findByText('wordlist.title')).toBeInTheDocument();
    expect(screen.queryByText('serve.home')).not.toBeInTheDocument();
  });

  it('shows a load error when the corpus is unavailable', async () => {
    stubFetch('serve', false);
    renderPlayer();
    expect(await screen.findByText('serve.empty')).toBeInTheDocument();
  });

  // #193: serve-mode results were recorded to history storage but the serve
  // home had no viewer. The shared HistoryPanel is now reachable behind a
  // toggle on the serve home; the v1 tab chrome stays out.
  it('surfaces device-local history behind a toggle on the serve home', async () => {
    stubFetch('serve');
    renderPlayer([
      {
        theme: 'Payments & Cashless Living',
        language: 'en',
        levelsCompleted: 2,
        totalLevels: 3,
        date: new Date().toISOString(),
        won: true,
      },
    ]);
    // Wait for the serve home itself first — the author-mode hub briefly
    // renders a same-named history tab button before the config resolves.
    await screen.findByText('serve.entriesCount:5');
    const toggle = await screen.findByRole('button', { name: /player\.tabs\.history/ });
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
    // Panel is collapsed until toggled.
    expect(screen.queryByText('player.history.title')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'true'));
    expect(await screen.findByText('player.history.title')).toBeInTheDocument();
    // Once as the domain card title, once as the history entry heading.
    expect(screen.getAllByText('Payments & Cashless Living')).toHaveLength(2);
    expect(screen.getByText('player.history.won')).toBeInTheDocument();
    expect(screen.queryByText('player.tabs.games')).not.toBeInTheDocument();
  });

  it('shows the empty history state on the serve home when nothing was played', async () => {
    stubFetch('serve');
    renderPlayer([]);
    await screen.findByText('serve.entriesCount:5');
    const toggle = await screen.findByRole('button', { name: /player\.tabs\.history/ });
    fireEvent.click(toggle);
    expect(await screen.findByText('player.history.noGames')).toBeInTheDocument();
  });

  it('keeps the v1 library UI in author mode', async () => {
    stubFetch('author');
    renderPlayer();
    await waitFor(() => expect(screen.getByText('player.title')).toBeInTheDocument());
    expect(screen.queryByText('serve.home')).not.toBeInTheDocument();
  });
});
