// Plays a film on a video element. canvas.js does the same for browsers that show see-through films in front of black.

export class VideoPlayer {
  /** What is seen, to put somewhere on the page. */
  element = document.createElement('video');
  /** Called when the last picture is there. */
  onend = null;
  #url = null;
  #ready = null;
  #calls = new Set(); // ways to call off those that wait for the next picture

  constructor() {
    const video = this.element;
    Object.assign(video, {
      muted: true,
      playsInline: true,
      preload: 'auto',
      disablePictureInPicture: true,
      tabIndex: -1,
    });
    video.addEventListener('ended', () => this.onend?.());
  }

  /** Is a film in it? */
  get isOpen() {
    return !!this.#url;
  }
  /** The time of the picture that is seen, in seconds. */
  get time() {
    return this.element.currentTime;
  }
  /** Is the last picture there? */
  get isOver() {
    return this.element.ended;
  }
  /** Width and height of its pictures, in points. */
  get size() {
    return [this.element.videoWidth, this.element.videoHeight];
  }
  /** How many pictures it had to leave out so far, because the computer was too slow. */
  get lost() {
    return this.element.getVideoPlaybackQuality().droppedVideoFrames;
  }

  /** Gets a film ready at its first picture. */
  async open(url) {
    const video = this.element;
    if (this.#url !== url) {
      this.shut();
      this.#url = url;
      this.#ready = new Promise((ok, no) => {
        video.onloadeddata = ok;
        video.onerror = () => {
          this.#url = null;
          no(Error(video.error?.message || 'The video did not open.'));
        };
      });
      video.src = url;
    }
    await this.#ready;
    if (video.currentTime) await this.seek(0);
  }

  seek(time) {
    const video = this.element;
    return new Promise((ok) => {
      video.onseeked = ok;
      video.currentTime = time;
      setTimeout(ok, 1500);
    });
  }

  play() {
    return this.element.play().catch((error) => {
      if (error.name !== 'AbortError') throw error;
    });
  }

  pause() {
    this.element.pause();
  }

  /** Calls back once, with its time, when the next picture is seen. */
  next(callback) {
    const video = this.element;
    let callOff;
    const seen = (time) => {
      this.#calls.delete(callOff);
      callback(time);
    };
    if (video.requestVideoFrameCallback) {
      const call = video.requestVideoFrameCallback((_, { mediaTime }) => seen(mediaTime));
      callOff = () => video.cancelVideoFrameCallback(call);
    } else {
      // Firefox before 132
      const before = this.time;
      const look = () => {
        if (this.time !== before) return seen(this.time);
        frame = requestAnimationFrame(look);
      };
      let frame = requestAnimationFrame(look);
      callOff = () => cancelAnimationFrame(frame);
    }
    this.#calls.add(callOff);
  }

  /** Gives back the film and the memory it took. */
  shut() {
    if (!this.#url) return;
    const video = this.element;
    // Firefox 162 calls no requestAnimationFrame() on the page any more when a film goes that still owes somebody a picture
    for (const callOff of this.#calls) callOff();
    this.#calls.clear();
    video.onerror = video.onloadeddata = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    this.#url = null;
  }
}
