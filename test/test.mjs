import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir, release } from 'node:os';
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

test('기록을 세어 결산 페이지를 만든다', () => {
  const home = mkdtempSync(join(tmpdir(), 'cats-')), year = new Date().getMonth() ? new Date().getFullYear() : new Date().getFullYear() - 1, at = `${year}-03-02T03:00:00.000Z`;
  const save = (dir, name, lines) => { const d = join(home, ...dir); mkdirSync(d, { recursive: true }); writeFileSync(join(d, name), lines.map(x => JSON.stringify(x)).join('\n')) };
  mkdirSync(join(home, 'Downloads'));
  save(['.claude', 'projects', 'p'], 's.jsonl', [
    { type: 'user', uuid: 'u1', sessionId: 's', timestamp: at, cwd: home, message: { content: '비밀 이야기' } },
    { type: 'assistant', uuid: 'a1', sessionId: 's', timestamp: at, message: { id: 'm1', model: 'claude-opus-4-5', usage: { output_tokens: 10 }, content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } }]);
  save(['.codex', 'sessions', '2026'], 'rollout-x.jsonl', [
    { type: 'session_meta', timestamp: at, payload: { id: 'c', cwd: home, source: 'cli' } },
    { type: 'event_msg', timestamp: at, payload: { type: 'user_message', message: '비밀 이야기 둘' } }]);
  const env = { ...process.env, HOME: home, USERPROFILE: home, NO_OPEN: '1' }; delete env.CLAUDE_CONFIG_DIR; delete env.CODEX_HOME;
  execFileSync(process.execPath, [join(import.meta.dirname, '../plugins/year-in-review/skills/year-in-review/scripts/year-in-review.js')], { env, cwd: home });
  const out = readdirSync(join(home, 'Downloads')); assert.equal(out.length, 1);
  const html = readFileSync(join(home, 'Downloads', out[0]), 'utf8'), { d } = JSON.parse(html.match(/id="data">(.*?)<\/script>/)[1]);
  assert.ok(!html.includes('비밀 이야기')); assert.ok(d.by.claude >= 1 && d.by.codex >= 1);
  if (process.platform !== 'win32' && !/microsoft/i.test(release())) assert.equal(d.prompts, 2); // 윈도우와 WSL 은 서로의 기록까지 세므로 더 나올 수 있다
});
