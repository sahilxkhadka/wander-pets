import { useRef, useState } from 'react';
import { Icon } from '@wander-pets/ui';
import { nameOf } from '../../words.js';
import { RoundButton } from '../parts/RoundButton.jsx';
import { Page } from '../parts/Page.jsx';
import { send } from '../store.js';
import { toast } from '../toast.js';
import css from './TodoPage.module.css';

const LONGEST = 200;
const CHEERS = ['jump', 'spin', 'five'];

function Editor({ text, onDone }) {
  const [draft, setDraft] = useState(text);
  const onKeyDown = (event) => {
    if (event.key === 'Enter') onDone(draft);
    if (event.key === 'Escape') onDone(text);
  };
  return (
    <input
      type="text"
      value={draft}
      maxLength={LONGEST}
      aria-label="Change the task"
      autoFocus
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => onDone(draft)}
    />
  );
}

function Task({ task, canStart, onTick, onStart }) {
  const { id, text, done } = task;
  const [isEditing, setEditing] = useState(false);
  const change = (next) => {
    setEditing(false);
    if (next.trim() && next !== text) void send({ do: 'task.edit', id, text: next });
  };
  return (
    <li className={done ? css.done : undefined}>
      <label>
        <input
          type="checkbox"
          checked={done}
          aria-label={`Done: ${text}`}
          onChange={(event) => onTick(task, event.currentTarget)}
        />
      </label>
      {isEditing ? (
        <Editor text={text} onDone={change} />
      ) : (
        <button type="button" className={css.words} title="Change" onClick={() => setEditing(true)}>
          {text}
        </button>
      )}
      {canStart && !done && (
        <RoundButton
          icon="play"
          title="Focus on this"
          label={`Focus on: ${text}`}
          onClick={() => onStart(id)}
        />
      )}
      <RoundButton
        icon="close"
        title="Remove"
        label={`Remove: ${text}`}
        onClick={() => send({ do: 'task.remove', id })}
      />
    </li>
  );
}

export function TodoPage({ state, scene, onFocus }) {
  const [text, setText] = useState('');
  const field = useRef(null);
  const tasks = [...state.tasks].sort((a, b) => a.done - b.done);

  const add = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    const saved = await send({ do: 'task.add', text });
    if (saved?.tasks.length > state.tasks.length) setText('');
    else if (saved) toast('The list is full. Remove some first.');
    field.current.focus();
  };

  const tick = async ({ id, done, paid }, box) => {
    await send({ do: 'task.toggle', id });
    box.focus(); // it has moved to its new place in the list
    if (done) return;
    if (state.timer.phase === 'focus') {
      scene.current.callOut('Well done!');
    } else {
      const cheer = CHEERS[Math.floor(Math.random() * CHEERS.length)];
      scene.current.trick(cheer, 'Well done!');
    }
    if (!paid) toast('Done. That is one more treat.', 2.2);
  };

  const start = async (task) => {
    await send({ do: 'start', phase: 'focus', task });
    onFocus();
  };

  return (
    <Page tab="todo">
      <form className={css.add} onSubmit={add}>
        <input
          ref={field}
          type="text"
          value={text}
          maxLength={LONGEST}
          placeholder="Add something to do"
          aria-label="Add something to do"
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
        />
        <button className="main">
          Add
          <Icon name="plus" />
        </button>
      </form>
      {tasks.length > 0 ? (
        <ul className={css.tasks}>
          {tasks.map((task) => (
            <Task
              key={task.id}
              task={task}
              canStart={state.timer.phase === 'idle'}
              onTick={tick}
              onStart={start}
            />
          ))}
        </ul>
      ) : (
        <p className="aside">
          Nothing on the list. Every task you finish earns {nameOf(state)} a treat.
        </p>
      )}
      {tasks.some((task) => task.done) && (
        <button
          type="button"
          className={`quiet ${css.clear}`}
          onClick={() => send({ do: 'task.clear' })}
        >
          Remove finished ones
        </button>
      )}
    </Page>
  );
}
