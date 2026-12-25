// Writes a video file that one can see through: VP9 pictures, each with a second picture that says how solid it is.
// The format is Matroska, as WebM uses it: tags in tags, each with its number, its length and what is in it.
// https://www.matroska.org/technical/elements.html

// prettier-ignore
const ID = {
  EBML: 0x1a45dfa3, EBMLVersion: 0x4286, EBMLReadVersion: 0x42f7, EBMLMaxIDLength: 0x42f2,
  EBMLMaxSizeLength: 0x42f3, DocType: 0x4282, DocTypeVersion: 0x4287, DocTypeReadVersion: 0x4285,
  Segment: 0x18538067,
  Info: 0x1549a966, TimestampScale: 0x2ad7b1, Duration: 0x4489, MuxingApp: 0x4d80, WritingApp: 0x5741,
  Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackNumber: 0xd7, TrackUID: 0x73c5, TrackType: 0x83, CodecID: 0x86,
  FlagLacing: 0x9c, DefaultDuration: 0x23e383, MaxBlockAdditionID: 0x55ee,
  Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba, AlphaMode: 0x53c0,
  Cluster: 0x1f43b675, Timestamp: 0xe7, BlockGroup: 0xa0, Block: 0xa1, ReferenceBlock: 0xfb,
  BlockAdditions: 0x75a1, BlockMore: 0xa6, BlockAddID: 0xee, BlockAdditional: 0xa5,
  Cues: 0x1c53bb6b, CuePoint: 0xbb, CueTime: 0xb3, CueTrackPositions: 0xb7, CueTrack: 0xf7, CueClusterPosition: 0xf1,
};

const join = (parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

/** A whole number, the largest byte first. */
const whole = (value, bytes = value < 256 ? 1 : value < 65536 ? 2 : 4) =>
  Uint8Array.from({ length: bytes }, (_, i) => Math.floor(value / 256 ** (bytes - 1 - i)) & 255);
const real = (value) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setFloat64(0, value);
  return out;
};
const text = (value) => new TextEncoder().encode(value);

/** The length of a tag, always in four bytes, so that it is known ahead where everything will stand. */
const lengthOf = (body) => {
  const out = whole(body.length, 4);
  out[0] |= 0x10;
  return out;
};
const idOf = (name) => whole(ID[name], Math.ceil(ID[name].toString(16).length / 2));
const tag = (name, ...inside) => {
  const body = join(inside);
  return join([idOf(name), lengthOf(body), body]);
};

/** What stands before a picture in its block: track 1, and its time after the first one of the cluster. */
const blockHead = (after) => Uint8Array.from([0x81, (after >> 8) & 255, after & 255, 0]);

/** One picture. before: how many milliseconds before it the last one was, which it builds on. */
const blockGroup = ({ colour, solid }, after, before) =>
  tag(
    'BlockGroup',
    tag('Block', blockHead(after), colour),
    tag(
      'BlockAdditions',
      tag('BlockMore', tag('BlockAddID', whole(1)), tag('BlockAdditional', solid)),
    ),
    ...(before ? [tag('ReferenceBlock', whole(65536 - before, 2))] : []),
  );

/** Pictures in groups that each begin with a key picture. */
function groupsOf(frames) {
  const groups = [];
  for (const frame of frames) {
    if (frame.key || !groups.length) groups.push([]);
    groups.at(-1).push({ ...frame, t: Math.round(frame.t) });
  }
  return groups;
}

/**
 * The file.
 * @param {{ w: number, h: number, fps: number, frames: { t: number, key: boolean, colour: Uint8Array, solid: Uint8Array }[] }}
 *   film t: the time of a picture in milliseconds. The first picture must be a key picture.
 */
export function webm({ w, h, fps, frames }) {
  const head = tag(
    'EBML',
    tag('EBMLVersion', whole(1)),
    tag('EBMLReadVersion', whole(1)),
    tag('EBMLMaxIDLength', whole(4)),
    tag('EBMLMaxSizeLength', whole(8)),
    tag('DocType', text('webm')),
    tag('DocTypeVersion', whole(4)),
    tag('DocTypeReadVersion', whole(2)),
  );
  const info = tag(
    'Info',
    tag('TimestampScale', whole(1e6, 3)), // times are in milliseconds
    tag('Duration', real((frames.length * 1000) / fps)),
    tag('MuxingApp', text('Wander Pets')),
    tag('WritingApp', text('Wander Pets')),
  );
  const tracks = tag(
    'Tracks',
    tag(
      'TrackEntry',
      tag('TrackNumber', whole(1)),
      tag('TrackUID', whole(1)),
      tag('FlagLacing', whole(0)),
      tag('TrackType', whole(1)),
      tag('CodecID', text('V_VP9')),
      tag('DefaultDuration', whole(Math.round(1e9 / fps), 4)),
      tag('MaxBlockAdditionID', whole(1)),
      tag(
        'Video',
        tag('PixelWidth', whole(w, 2)),
        tag('PixelHeight', whole(h, 2)),
        tag('AlphaMode', whole(1)),
      ),
    ),
  );
  const groups = groupsOf(frames);
  const clusters = groups.map((group) =>
    tag(
      'Cluster',
      tag('Timestamp', whole(group[0].t, 4)),
      ...group.map((frame, i) =>
        blockGroup(frame, frame.t - group[0].t, i && frame.t - group[i - 1].t),
      ),
    ),
  );
  /** Where each cluster stands, so that a player can jump to it. */
  const cues = (places) =>
    tag(
      'Cues',
      ...groups.map((group, i) =>
        tag(
          'CuePoint',
          tag('CueTime', whole(group[0].t, 4)),
          tag(
            'CueTrackPositions',
            tag('CueTrack', whole(1)),
            tag('CueClusterPosition', whole(places[i], 4)),
          ),
        ),
      ),
    );
  let next = info.length + tracks.length + cues(groups.map(() => 0)).length;
  const places = clusters.map((cluster) => {
    const place = next;
    next += cluster.length;
    return place;
  });
  const segment = tag('Segment', info, tracks, cues(places), ...clusters);
  return new Blob([head, segment], { type: 'video/webm' });
}
