import { useEffect, useState } from 'react';
import { HOMES, LOOKS } from '@wander-pets/react';
import { Extensions } from './components/Extensions.jsx';
import { Footer } from './components/Footer.jsx';
import { HowMade } from './components/HowMade.jsx';
import { InReact } from './components/InReact.jsx';
import { Studio } from './components/Studio.jsx';
import { useKennel } from './hooks/useKennel.js';
import { useStored } from './hooks/useStored.js';
import { PAPERS } from './papers.js';

const placeOf = (dog) => (typeof dog === 'string' ? HOMES[dog] : dog.place);

export function App() {
  const kennel = useKennel();
  const [look, setLook] = useStored('wander-pets-look', (stored) =>
    LOOKS.includes(stored) ? stored : 'auto',
  );
  const [draft, setDraft] = useState(null); // the dog in the editor
  const [, paper] = PAPERS[placeOf(draft ?? kennel.dog)];

  // Every dog has paper of its own colour, and on a phone the bar of the browser takes it too.
  useEffect(() => {
    document.documentElement.style.setProperty('--paper', paper);
    document.querySelector('meta[name=theme-color]').content = paper;
  }, [paper]);

  return (
    <>
      <main>
        <Studio {...{ kennel, look, setLook, draft, setDraft }} />
        <InReact dog={kennel.dog} look={look} />
        <HowMade />
        <Extensions />
      </main>
      <Footer />
    </>
  );
}
