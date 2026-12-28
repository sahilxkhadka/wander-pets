import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { HOMES, keepOnly, startFrom } from '@wander-pets/react';
import { GUIDES } from '../guides.js';
import { MOST_DOGS } from '../rules.js';
import { dogOf } from '../words.js';
import { useSounds } from './hooks/useSounds.js';
import { BreaksPage } from './pages/BreaksPage.jsx';
import { DogsPage } from './pages/DogsPage.jsx';
import { EditPage } from './pages/EditPage.jsx';
import { FocusPage } from './pages/FocusPage.jsx';
import { GuidePage } from './pages/GuidePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { TodoPage } from './pages/TodoPage.jsx';
import { WeekPage } from './pages/WeekPage.jsx';
import { Scene } from './parts/Scene.jsx';
import { Seam } from './parts/Seam.jsx';
import { Tabs } from './parts/Tabs.jsx';
import { Toast } from './parts/Toast.jsx';
import { TABS } from './parts/tabs.js';
import { showScheme } from './scheme.js';
import { send, useSaved } from './store.js';
import { toast } from './toast.js';
import css from './Panel.module.css';

const isTab = (id) => TABS.some(([tab]) => tab === id);

export function Panel() {
  const { state, faces } = useSaved();
  const { timer, settings } = state;
  const scene = useRef(null);
  const [page, setPage] = useState('focus');
  const [tab, setTab] = useState('focus'); // the last one that was open: the settings and the editor lead back to it
  const [draft, setDraft] = useState(null); // the dog in the editor
  const [guide, setGuide] = useState(null); // the guided break: { kind, back: the page to return to }
  const [painting, setPainting] = useState(null); // how far a home-made dog is
  const sounds = useSounds(settings.volume);

  const dog = dogOf(state);
  const isOwn = typeof dog === 'object';
  const isFocusing = timer.phase === 'focus' && timer.running;

  const mood =
    guide?.kind === 'breathe' ? 'breathe' : isFocusing && !guide && !draft ? 'rest' : 'free';

  // The place where the dog is sets the colours of the whole panel.
  const shown = draft ?? dog;
  const place = typeof shown === 'string' ? HOMES[shown] : shown.place;
  useEffect(() => {
    document.documentElement.dataset.place = place;
  }, [place]);

  useEffect(() => showScheme(settings.scheme), [settings.scheme]);

  // What was painted of a dog goes with it.
  const all = JSON.stringify(state.own);
  useEffect(() => void keepOnly(JSON.parse(all)), [all]);

  const open = (id) => {
    setGuide(null);
    setDraft(null);
    if (isTab(id)) setTab(id);
    setPage(id);
  };

  const edit = (which) => {
    if (!which && state.own.length >= MOST_DOGS) {
      toast('Twelve dogs is the most. Remove one first.');
      return;
    }
    setDraft(which ?? { ...startFrom(isOwn ? dog.base : dog), name: '', id: null });
    setPage('edit');
  };

  const runGuide = (kind) => {
    setDraft(null);
    setGuide({ kind, back: page === 'guide' ? 'breaks' : page });
    setPage('guide');
  };

  const finishGuide = async () => {
    const { kind, back } = guide;
    open(back);
    await send({ do: 'did', what: kind });
    if (isFocusing) scene.current.callOut('Well done!');
    else scene.current.trick('wag', 'Well done!');
  };

  // The round is over.
  const ring = useEffectEvent(() => scene.current.trick('bow', 'Break time!', 2.4));
  const before = useRef(timer);
  useEffect(() => {
    const was = before.current;
    before.current = timer;
    const isOver = was.phase === 'focus' && timer.phase !== 'focus' && was.endAt !== timer.endAt;
    if (isOver && (timer.phase === 'rest' || timer.next === 'rest')) ring();
  }, [timer]);

  // The background worker has reminded somebody, and the dog acts it out.
  const remind = useEffectEvent(({ event } = {}) => {
    if (draft || guide) return;
    if (event === 'water') scene.current.trick('drink', 'Water time');
    if (event === 'eyes') scene.current.trick('gaze', 'Look far away');
    if (event === 'stand') scene.current.trick('bow', 'Up you get!');
  });

  // Somebody has clicked on a notification.
  const show = useEffectEvent(({ what, at }) => {
    if (Date.now() - at > 60_000) return;
    void chrome.storage.session.remove('show');
    if (what in GUIDES) runGuide(what);
    if (what === 'water') {
      open('breaks');
      scene.current.trick('drink', 'Water time');
    }
  });

  useEffect(() => {
    const onMessage = (message) => {
      remind(message);
    };
    const onChange = (changes, area) => {
      if (area === 'session' && changes.show?.newValue) show(changes.show.newValue);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    chrome.storage.onChanged.addListener(onChange);
    void chrome.storage.session.get('show').then((stored) => stored.show && show(stored.show));
    return () => {
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onChange);
    };
  }, []);

  const pages = {
    focus: () => <FocusPage state={state} />,
    todo: () => <TodoPage state={state} scene={scene} onFocus={() => open('focus')} />,
    breaks: () => <BreaksPage {...{ state, scene, sounds }} onGuide={runGuide} />,
    dogs: () => <DogsPage {...{ state, faces, painting }} onEdit={edit} />,
    week: () => <WeekPage state={state} />,
    settings: () => <SettingsPage state={state} onBack={() => open(tab)} />,
    edit: () => (
      <EditPage
        draft={draft}
        onChange={setDraft}
        onSaved={(saved) => {
          scene.current.greet(saved);
          open('dogs');
        }}
        onBack={() => open('dogs')}
      />
    ),
    guide: () => (
      <GuidePage
        key={guide.kind}
        {...{ state, scene }}
        kind={guide.kind}
        onStop={() => open(guide.back)}
        onDone={finishGuide}
      />
    ),
  };

  return (
    <div className={css.panel}>
      <Scene
        ref={scene}
        {...{ state, faces, draft, painting, mood }}
        headphones={!!sounds.playing}
        onPainting={setPainting}
        onSettings={() => open(page === 'settings' ? tab : 'settings')}
      />
      <section className={css.sheet}>
        <Seam state={state} />
        {pages[page]()}
      </section>
      <Tabs page={page} tab={tab} onOpen={open} />
      <Toast />
    </div>
  );
}
