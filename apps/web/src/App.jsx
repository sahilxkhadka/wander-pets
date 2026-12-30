import { useEffect, useState } from 'react';
import { HOMES, LOOKS } from '@wander-pets/react';
import { Extensions } from './components/Extensions.jsx';
import { Footer } from './components/Footer.jsx';
import { Header } from './components/Header.jsx';
import { UseIt } from './components/UseIt.jsx';
import { Yard } from './components/Yard.jsx';
import { useKennel } from './hooks/useKennel.js';
import { useScheme } from './hooks/useScheme.js';
import { useStored } from './hooks/useStored.js';
import { recolour } from './recolour.js';

const placeOf = (dog) => (typeof dog === 'string' ? HOMES[dog] : dog.place);

export function App() {
  const kennel = useKennel();
  const [look, setLook] = useStored('wander-pets-look', (stored) =>
    LOOKS.includes(stored) ? stored : 'auto',
  );
  const [draft, setDraft] = useState(null); // the dog in the editor
  const [scheme, setScheme] = useScheme();
  const place = placeOf(draft ?? kennel.dog);

  // The place where the dog is sets the colours of the whole page.
  useEffect(() => recolour('place', place), [place]);

  // A link to a part of the page, like #chrome: the browser has looked for it before it was there.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <>
      <Header scheme={scheme} onScheme={setScheme} />
      <main>
        <Yard {...{ kennel, look, setLook, draft, setDraft }} />
        <UseIt dog={kennel.dog} look={look} />
        <Extensions />
      </main>
      <Footer />
    </>
  );
}
