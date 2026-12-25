import { useRef } from 'react';
import { Icon } from '@wander-pets/ui';
import { TABS } from './tabs.js';
import css from './Tabs.module.css';

const STEPS = { ArrowRight: 1, ArrowLeft: -1 };

export function Tabs({ page, tab, onOpen }) {
  const list = useRef(null);
  const walk = (event) => {
    const step = STEPS[event.key];
    if (!step) return;
    const at = TABS.findIndex(([id]) => id === tab);
    const next = (at + step + TABS.length) % TABS.length;
    onOpen(TABS[next][0]);
    list.current.children[next].focus();
  };
  return (
    <nav ref={list} className={css.tabs} role="tablist" aria-label="Sections" onKeyDown={walk}>
      {TABS.map(([id, name]) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-controls={id === page ? `page-${id}` : undefined}
          aria-selected={id === page}
          tabIndex={id === tab ? 0 : -1}
          onClick={() => onOpen(id)}
        >
          <Icon name={id} />
          {name}
        </button>
      ))}
    </nav>
  );
}
