// One of the threads that paint, see crew.js.
import { parentPort } from 'node:worker_threads';
import * as faces from './faces.js';
import * as films from './films.js';
import * as paper from './paper.js';
import * as places from './places.js';
import * as poses from './poses.js';
import * as strips from './strips.js';

const CAN = { ...faces, ...films, ...paper, ...places, ...poses, ...strips };

parentPort.on('message', async ({ name, job }) => {
  parentPort.postMessage(await CAN[name](job));
});
