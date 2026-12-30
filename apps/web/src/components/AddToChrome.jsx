import { CHROME_ZIP } from '../links.js';
import { CopyButton } from './CopyButton.jsx';
import css from './Extensions.module.css';

const PAGE = 'chrome://extensions'; // no web page may link there, so it can be copied

/** The download, and how to add it by hand, while the extension is not in the Chrome Web Store. */
export function AddToChrome({ docs }) {
  return (
    <>
      <div>
        <a className="button main" href={CHROME_ZIP}>
          Download for Chrome
        </a>
        <span>Free, 47 MB, for a computer</span>
      </div>
      <ol>
        <li>
          Unpack the zip: double-click it on a Mac, on Windows right-click it and choose “Extract
          All”. You get a folder.
        </li>
        <li>Move the folder to a place where it can stay. Chrome goes on reading it from there.</li>
        <li>
          Open <code>{PAGE}</code> in a new tab.
          <CopyButton text={PAGE} className={css.copy}>
            Copy
          </CopyButton>
        </li>
        <li>Turn on “Developer mode” at the top right.</li>
        <li>Click “Load unpacked” and choose the folder. The zip itself stays grey there.</li>
        <li>Click the puzzle piece beside the address bar, then Wander Pets.</li>
      </ol>
      <p>
        It does not update by itself. <a href={docs}>More about it, and what it may do</a>
      </p>
    </>
  );
}
