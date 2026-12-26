import { useEffect, useState } from 'react';
import { HOMES, LOOKS } from '@wander-pets/react';
import { Extensions } from './components/Extensions.jsx';
import { Footer } from './components/Footer.jsx';
import { Header } from './components/Header.jsx';
import { UseIt } from './components/UseIt.jsx';
import { Yard } from './components/Yard.jsx';
import { useKennel } from './hooks/useKennel.js';
import { useStored } from './hooks/useStored.js';

const placeOf = (dog) => (typeof dog === 'string' ? HOMES[dog] : dog.place);

export function App() {
  const kennel = useKennel();
  const [look, setLook] = useStored('wander-pets-look', (stored) =>
    LOOKS.includes(stored) ? stored : 'auto',
  );
  const [draft, setDraft] = useState(null); // the dog in the editor
  const place = placeOf(draft ?? kennel.dog);

  // The place where the dog is sets the colours of the whole page. They change in one go: if every button and line faded into
  // its new colour, a weak phone would paint the whole page anew for each step of that.
  useEffect(() => {
    const { dataset } = document.documentElement;
    if (dataset.place === place) return;
    dataset.turns = '';
    dataset.place = place;
    const timer = setTimeout(() => delete dataset.turns, 100);
    return () => clearTimeout(timer);
  }, [place]);

  return (
    <>
      <Header />
      <main>
        <Yard {...{ kennel, look, setLook, draft, setDraft }} />
        <UseIt dog={kennel.dog} look={look} />
        <Extensions />
      </main>
      <Footer />
    </>
  );
}
