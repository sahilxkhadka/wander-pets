import { HOW_THEY_ARE_MADE } from '../links.js';
import none from '../images/dogs/hairs-0.webp';
import few from '../images/dogs/hairs-5000.webp';
import more from '../images/dogs/hairs-30000.webp';
import all from '../images/dogs/hairs-120000.webp';
import css from './HowMade.module.css';

const STEPS = [
  [none, 'No hair'],
  [few, '5,000 hairs'],
  [more, '30,000 hairs'],
  [all, '120,000 hairs'],
];

export function HowMade() {
  return (
    <>
      <section className="part">
        <h2>How they are made</h2>
        <div>
          <p>
            By a program, one hair at a time. A script moves the skeleton through a trick. Then up
            to 120,000 hairs are laid on the body, and for each one that can be seen the program
            works out how much sun and sky it gets. It takes less than a second for a picture, on an
            ordinary processor. There are 29 short films of every dog.
          </p>
          <p>
            All five look like street dogs, because they were made after five of them. No photo of
            them is in here.
          </p>
          <p>
            <a href={HOW_THEY_ARE_MADE}>The long version</a>
          </p>
        </div>
      </section>
      <div className={css.steps}>
        {STEPS.map(([picture, title]) => (
          <figure key={title}>
            <div aria-hidden="true">
              <img src={picture} alt="" width="768" height="400" loading="lazy" />
            </div>
            <figcaption>{title}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
