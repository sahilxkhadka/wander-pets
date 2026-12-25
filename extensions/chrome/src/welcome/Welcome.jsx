import { Icon, Logo } from '@wander-pets/ui';
import group from '@wander-pets/ui/group.webp';
import { useEffect, useState } from 'react';

/** The page that opens once after installing. Chrome only lets an extension open its side panel after a click. */
export function Welcome() {
  const [windowId, setWindowId] = useState(null);
  const [shortcut, setShortcut] = useState(null);
  const [hasFailed, setFailed] = useState(false);

  useEffect(() => {
    void chrome.windows.getCurrent().then(({ id }) => setWindowId(id));
    void chrome.commands
      .getAll()
      .then((all) => setShortcut(all.find(({ name }) => name === '_execute_action')?.shortcut));
  }, []);

  const open = () =>
    chrome.sidePanel.open({ windowId }).then(
      () => setFailed(false),
      () => setFailed(true),
    );

  return (
    <>
      <Logo />
      <figure>
        <img
          src={group}
          alt="Rusty, Bodhi, Tiger, Toffee and Shadow together on a beach"
          width="1600"
          height="900"
        />
        <figcaption className="aside">
          Rusty, Bodhi, Tiger, Toffee and Shadow. One of them comes with you.
        </figcaption>
      </figure>
      <div>
        <h1>Your dog waits in the side panel</h1>
        <p>It lies down while you focus, gets you up for breaks, and does tricks when you ask.</p>
        <button type="button" className="main" onClick={open}>
          Open the panel
          <Icon name="dogs" />
        </button>
        {hasFailed && (
          <p role="status">
            Chrome did not open it. Click the Wander Pets icon next to the address bar instead.
          </p>
        )}
      </div>
      <ul>
        <li>
          <h2>Keep it close</h2>
          Click the puzzle piece next to the address bar, then the pin beside Wander Pets.
        </li>
        <li>
          <h2>Call it by keyboard</h2>
          {shortcut ? (
            <>
              <kbd>{shortcut}</kbd> opens the panel.
            </>
          ) : (
            'You can set a key under chrome://extensions/shortcuts.'
          )}
        </li>
        <li>
          <h2>Any computer will do</h2>
          Your dog plays short films and holds still in between. Under Dogs you can also have it as
          pixel art, drawn, or live in 3D.
        </li>
      </ul>
    </>
  );
}
