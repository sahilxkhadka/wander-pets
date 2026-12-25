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
      <img src="icons/128.png" alt="" width="64" height="64" />
      <h1>Your dog is in the side panel</h1>
      <p>It lies down while you focus, gets you up for breaks, and does tricks when you ask.</p>
      <button type="button" onClick={open}>
        Open the panel
      </button>
      {hasFailed && (
        <p role="status">
          Chrome did not open it. Click the Wander Pets icon next to the address bar instead.
        </p>
      )}
      <ul>
        <li>
          <b>Keep it close.</b> Click the puzzle piece next to the address bar, then the pin beside
          Wander Pets.
        </li>
        <li>
          <b>By keyboard.</b>{' '}
          {shortcut
            ? `${shortcut} opens the panel.`
            : 'You can set a key under chrome://extensions/shortcuts.'}
        </li>
        <li>
          <b>Any computer.</b> Your dog plays short films and holds still in between, so it asks
          little of your computer. Under Dogs you can also have it as pixel art, drawn, or live in
          3D.
        </li>
      </ul>
    </>
  );
}
