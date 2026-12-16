import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { sort, dress, seal, openArt, person } from '../site/cards.mjs';
import { render, gallery } from '../site/render.mjs';

const card = { type: 'streak', tr: ['multi', 'marathon', 'commit'], act: 165, g: 13, year: 2026, v: { best: 40, busy: 14, per: 72, cpd: 17 } };
const issue = (number, login, body, type = 'User') => ({ number, user: { login, type }, body, labels: [], created_at: '2026-12-16T00:00:00Z' });
const form = c => '### 카드 값\n\n```json\n' + JSON.stringify(c) + '\n```';

test('한 사람에 새 카드 한 장만 남고, 이상한 값은 걸러진다', () => {
  const r = sort([issue(1, 'a', form(card)), issue(2, 'a', form({ ...card, g: 3 })), issue(3, 'b', form({ ...card, type: '<img>' })), issue(4, 'c', null), issue(5, 'd', form({ ...card, v: { ...card.v, best: '40' } })), issue(6, 'bot', form(card), 'Bot'), issue(7, 'e', form({ ...card, x: '<script>' }))]);
  assert.deepEqual(r.cards.map(c => [c.name, c.card.g]), [['e', 13], ['a', 3]]);
  assert.deepEqual(r.cards[0].card, card);
  assert.deepEqual([r.old, r.broken], [[1], [5, 4, 3]]);
});

test('커스텀 그림은 그 GitHub 아이디의 카드에만 붙는다', () => {
  const r = dress([{ name: 'a', card, at: 1, number: 1 }, { name: 'b', card, at: 2, number: 2 }, { name: 'constructor', card, at: 3, number: 3 }], { a: ['x', 'y'], c: ['z'] }, id => ({ id }));
  assert.deepEqual(r.cards.map(c => [c.name, c.art, c.arts]), [['a', 'x', ['x', 'y']], ['b', undefined, undefined], ['constructor', undefined, undefined]]);
  assert.deepEqual(r.arts, [{ id: 'x' }, { id: 'y' }]);
});

test('잠긴 커스텀은 열쇠가 맞고 처음 올린 사람일 때만 붙는다', () => {
  const id = '0123456789', key = Buffer.alloc(32, 7).toString('base64url'), file = seal(key, deflateRawSync(JSON.stringify({ id, label: '그림' })));
  const unlock = (i, k) => { if (i !== id) throw new Error('없는 그림'); return openArt(k, file) }, put = (n, who, art, more) => ({ ...issue(n, who, form({ ...card, art })), ...more });
  const run = l => { const r = sort(l); return dress(r.cards, {}, x => x, unlock, r.owner).cards.filter(c => c.art).map(c => c.name) };
  assert.deepEqual(run([put(1, 'a', [id, key]), put(2, 'b', [id, key])]), ['a']);
  const was = { labels: [{ name: 'card' }, { name: 'art-' + id }], state: 'closed' };
  assert.deepEqual(run([put(5, 'a', [id, key], was), put(6, 'b', [id, key]), put(7, 'a', [id, key])]), ['a']); // 주인이 내렸다 다시 올려도 그대로다
  for (const art of [[id, 'A'.repeat(43)], ['9876543210', key], ['../../x', key], [id], 'x', { 0: id, 1: key }]) assert.deepEqual(run([put(1, 'a', art)]), []);
  assert.equal(sort([put(1, 'a', [id])]).cards.length, 1); // 커스텀이 이상해도 원래 카드는 올라간다
  assert.deepEqual(person('cat-ab12 '), person('CATAB12'));
});

test('갤러리 방식에 맞는 페이지가 나오고 올리기 키는 들어가지 않는다', () => {
  const a = render(gallery(), 'dev-cats', { cards: [], arts: [] }), b = render({ repo: 'o/r', url: 'https://x/', api: 'https://api.x/', key: 'SECRET' }, 'm');
  assert.match(a, /connect-src 'none'/); assert.match(b, /connect-src https:\/\/api\.x\/;/);
  assert.ok(!b.includes('SECRET')); for (const h of [a, b]) assert.ok(!/\{\{|<!--\/?(api|github)-->|\/\*(SHARED|FONT)\*\//.test(h));
});

test('기록을 세어 결산 페이지를 만든다', async () => {
  const home = mkdtempSync(join(tmpdir(), 'cats-')), year = new Date().getMonth() ? new Date().getFullYear() : new Date().getFullYear() - 1, at = `${year}-03-02T03:00:00.000Z`;
  const save = (dir, name, lines) => { const d = join(home, ...dir); mkdirSync(d, { recursive: true }); writeFileSync(join(d, name), lines.map(x => JSON.stringify(x)).join('\n')) };
  mkdirSync(join(home, 'Downloads'));
  save(['.claude', 'projects', 'p'], 's.jsonl', [
    { type: 'user', uuid: 'u1', sessionId: 's', timestamp: at, cwd: home, message: { content: '비밀 이야기' } },
    { type: 'assistant', uuid: 'a1', sessionId: 's', timestamp: at, message: { id: 'm1', model: 'claude-opus-4-5', usage: { output_tokens: 10 }, content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } }]);
  save(['.codex', 'sessions', '2026'], 'rollout-x.jsonl', [
    { type: 'session_meta', timestamp: at, payload: { id: 'c', cwd: home, source: 'cli' } },
    { type: 'event_msg', timestamp: at, payload: { type: 'user_message', message: '비밀 이야기 둘' } }]);
  // Kiro: 파일에 하나, DB 에 하나. 겹친 메시지와 하위 에이전트의 대화는 세지 않는다
  const sec = Date.parse(at) / 1e3, kiro = (id, more, text) => {
    save(['.kiro', 'sessions', 'cli'], id + '.json', [{ session_id: id, cwd: home, created_at: at, ...more }]);
    save(['.kiro', 'sessions', 'cli'], id + '.jsonl', [{ version: 'v1', kind: 'Prompt', data: { message_id: 'p', content: [{ kind: 'text', data: text }], meta: { timestamp: sec } } }, { version: 'v1', kind: 'AssistantMessage', data: { message_id: 'a', content: [{ kind: 'toolUse', data: { toolUseId: id + 't', name: 'shell' } }] } }]) };
  kiro('k1', {}, '비밀 이야기 셋째'); kiro('k2', { parent_session_id: 'k1', session_created_reason: 'subagent' }, '비밀 이야기 하위'); kiro('k3', { parent_session_id: 'k1', session_created_reason: 'rewind' }, '비밀 이야기 셋째');
  const { DatabaseSync } = await import('node:sqlite'), dir = join(home, '.local/share/kiro-cli'); mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(join(dir, 'data.sqlite3')), turn = (prompt, t) => ({ user: { timestamp: t, content: { Prompt: { prompt } } }, request_metadata: { tool_use_ids_and_names: [['d1', 'fs_read']] } });
  db.exec('create table conversations_v2(key text,conversation_id text,value text,created_at integer,updated_at integer)');
  db.prepare('insert into conversations_v2 values(?,?,?,?,?)').run(home, 'k0', JSON.stringify({ history: [turn('비밀 이야기 넷째야', `${year}-04-02T03:00:00Z`), turn('/usage', `${year}-04-02T03:01:00Z`), { user: { timestamp: null, content: { ToolUseResults: {} } } }] }), Date.parse(at), 0); db.close();
  const env = { ...process.env, HOME: home, USERPROFILE: home, NO_OPEN: '1', ONLY_HOME: '1' }; delete env.CLAUDE_CONFIG_DIR; delete env.CODEX_HOME;
  execFileSync(process.execPath, [join(import.meta.dirname, '../plugins/year-in-review/skills/year-in-review/scripts/year-in-review.js')], { env, cwd: home });
  const out = readdirSync(join(home, 'Downloads')); assert.equal(out.length, 1); assert.match(out[0], /^claude-codex-kiro-/);
  const html = readFileSync(join(home, 'Downloads', out[0]), 'utf8'), { d } = JSON.parse(html.match(/id="data">(.*?)<\/script>/)[1]);
  assert.ok(!html.includes('비밀 이야기'));
  assert.deepEqual([d.prompts, d.by], [4, { claude: 1, codex: 1, kiro: 2 }]);
  assert.deepEqual(Object.fromEntries(d.tools), { '명령 실행': 4, '파일 읽기·검색': 1 });
});

test('한국어 문구마다 영어가 있다', () => {
  const root = join(import.meta.dirname, '..'), dir = 'plugins/year-in-review/skills/year-in-review/scripts/', en = JSON.parse(readFileSync(join(root, dir, 'en.json'), 'utf8')), ko = /[가-힣]/, keys = new Set;
  for (const f of [dir + 'template.html', 'site/page.html']) {
    const t = readFileSync(join(root, f), 'utf8').replace(/<!--api-->[^]*?<!--\/api-->/g, ''); // 사내용 갤러리의 글은 한국어만 있다
    for (const m of t.matchAll(/\bT\('([^']*)'/g)) keys.add(m[1]);
    for (let i = -1; (i = t.indexOf('T`', i + 1)) >= 0;) { if (/\w/.test(t[i - 1])) continue; let k = '', n = 0; for (let j = i + 2; t[j] !== '`'; j++) if (t.startsWith('${', j)) { for (let d = 0; ; j++) if (t[j] === '{') d++; else if (t[j] === '}' && !--d) break; k += `{${n++}}` } else k += t[j]; keys.add(k) }
    for (const m of t.slice(t.indexOf('<body>'), t.indexOf('<script')).replace(/<(h1|code)\b[^]*?<\/\1>/g, '').matchAll(/>([^<>]*[가-힣][^<>]*)<|aria-label="([^"]*)"/g)) { const k = (m[1] ?? m[2]).trim(); if (!Object.keys(en).some(x => x === k || x.includes('<') && x.includes(k))) keys.add(k) }
  }
  assert.deepEqual([...keys].filter(k => ko.test(k) && !(k in en)), []);
  for (const [k, v] of Object.entries(en)) { assert.ok(!ko.test(v), v); assert.deepEqual(new Set(v.match(/\{\d\}/g)), new Set(k.match(/\{\d\}/g)), k) }
});
