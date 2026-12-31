// a pretend model on this computer: answers Claude Code with a fixed play, so that its screen, its logs and its timing can be studied without an account
import http from 'http'; import fs from 'fs';
const wait = ms => new Promise(r => setTimeout(r, ms)), PORT = +process.argv[2] || 8123, LOG = process.argv[4];
const PLAY = (await import(process.argv[3] ?? './play1.mjs')).default; let n = 0;
http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c; const url = q.url.split('?')[0]; let j = {}; try { j = JSON.parse(body || '{}'); } catch {}
  const tools = (j.tools ?? []).length, sub = /You are an agent for Claude Code|subagent|agent for Claude/i.test(JSON.stringify(j.system ?? '').slice(0, 3000));
  if (LOG) fs.appendFileSync(LOG, `${Date.now()} ${q.method} ${q.url} model=${j.model} tools=${tools} msgs=${(j.messages ?? []).length} stream=${j.stream} sub=${sub}\n`);
  if (url.endsWith('/count_tokens')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"input_tokens":1234}'); }
  if (!url.endsWith('/v1/messages')) { r.writeHead(404, { 'content-type': 'application/json' }); return r.end('{"type":"error","error":{"type":"not_found_error","message":"no"}}'); }
  const send = (t, d) => r.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`), id = 'msg_' + Math.random().toString(36).slice(2), usage = { input_tokens: 12, cache_creation_input_tokens: 800, cache_read_input_tokens: 21000 + n * 9000, output_tokens: 5 };
  const blocks = !tools || !j.stream ? [{ text: JSON.stringify({ title: process.env.TITLE ?? 'Fix the cart total' }), ms: 200 }] : await PLAY({ j, sub, n: sub ? -1 : n++, last: JSON.stringify((j.messages ?? []).at(-1) ?? '').slice(0, 400) });
  if (!j.stream) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ id, type: 'message', role: 'assistant', model: j.model, content: [{ type: 'text', text: blocks[0].text ?? 'ok' }], stop_reason: 'end_turn', stop_sequence: null, usage })); }
  if (blocks.error) { r.writeHead(blocks.error, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })); }
  r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); send('message_start', { message: { id, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage } });
  let i = 0, tool = false; for (const b of blocks) {
    if (b.wait) { await wait(b.wait); continue; }
    if (b.think !== undefined) { send('content_block_start', { index: i, content_block: { type: 'thinking', thinking: '', signature: '' } }); const w = b.think.split(' '); for (const x of w) { send('content_block_delta', { index: i, delta: { type: 'thinking_delta', thinking: x + ' ' } }); await wait((b.ms ?? 1000) / w.length); } send('content_block_delta', { index: i, delta: { type: 'signature_delta', signature: 'c2ln' } }); }
    else if (b.tool) { tool = true; send('content_block_start', { index: i, content_block: { type: 'tool_use', id: 'toolu_' + Math.random().toString(36).slice(2), name: b.tool, input: {} } }); const s = JSON.stringify(b.input), k = Math.max(20, s.length >> 3); for (let a = 0; a < s.length; a += k) { send('content_block_delta', { index: i, delta: { type: 'input_json_delta', partial_json: s.slice(a, a + k) } }); await wait((b.ms ?? 300) / 8); } }
    else { send('content_block_start', { index: i, content_block: { type: 'text', text: '' } }); const w = b.text.split(' '); for (const x of w) { send('content_block_delta', { index: i, delta: { type: 'text_delta', text: x + ' ' } }); await wait((b.ms ?? 600) / w.length); } }
    send('content_block_stop', { index: i }); i++; }
  send('message_delta', { delta: { stop_reason: tool ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 150 } }); send('message_stop', {}); r.end();
}).listen(PORT, '127.0.0.1', () => console.log('listening', PORT));
