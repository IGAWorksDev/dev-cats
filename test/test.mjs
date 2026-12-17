import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { sort, dress, seal, openArt, person, clean } from '../site/cards.mjs';
import { render, gallery } from '../site/render.mjs';

const card = { type: 'streak', tr: ['multi', 'marathon', 'commit'], act: 165, g: 13, year: 2026, v: { best: 40, busy: 14, per: 72, cpd: 17 } };
const issue = (number, login, body, type = 'User') => ({ number, user: { login, type }, body, labels: [], created_at: '2026-12-16T00:00:00Z' });
const form = c => '### 카드 값\n\n```json\n' + JSON.stringify(c) + '\n```';

test('한 사람에 새 카드 한 장만 남고, 이상한 값은 걸러진다', () => {
  const r = sort([issue(1, 'a', form(card)), issue(2, 'a', form({ ...card, g: 3 })), issue(3, 'b', form({ ...card, type: '<img>' })), issue(4, 'c', null), issue(5, 'd', form({ ...card, v: { ...card.v, best: '40' } })), issue(6, 'bot', form(card), 'Bot'), issue(7, 'e', form({ ...card, x: '<script>' }))]);
  assert.deepEqual(r.cards.map(c => [c.name, c.card.g]), [['e', 13], ['a', 3]]);
  assert.deepEqual(r.cards[0].card, card);
  assert.deepEqual([r.old, r.broken], [[1], [5, 4, 3]]);
  const now = { ...card, v: { best: 40, busy: 14, per: 72, cpc: 19 } }; assert.deepEqual(sort([issue(1, 'a', form(now))]).cards[0].card, now); // 커밋한 날 평균
  const soup = { ...card, type: 'soup', v: { busy: 14, per: 72, cpc: 19 } }; assert.deepEqual(sort([issue(1, 'a', form(soup))]).cards[0].card, soup); // 국밥은 값이 없다
  assert.equal(sort([issue(1, 'a', form({ ...card, tr: ['soup', 'multi', 'marathon'] }))]).cards.length, 0);
});

test('등급은 재료로 다시 세고, 말이 안 되는 카드는 받지 않는다', () => {
  const gs = { n: 3300, run: 45, avg: 20, tpm: 6 }, c = { ...card, g: 15, gs }; // 메시지 3300개를 165일 중 165일에 썼다
  assert.equal(clean(c).g, 12); // 적힌 15는 버리고 다시 센다
  for (const x of [{ run: 200 }, { avg: 21 }, { n: 40 }, { tpm: -1 }, { n: 3300.5 }]) assert.throws(() => clean({ ...c, gs: { ...gs, ...x } }), JSON.stringify(x));
  assert.throws(() => clean({ ...c, v: { ...card.v, best: 46 } })); // 달력 연속이 평일 연속보다 길 수 없다
  const sprout = { type: 'newbie', tr: ['streak', 'chat', 'marathon'], act: 1, g: 15, year: 2026, v: { n: 1, best: 1, avg: 1, per: 1 } };
  assert.throws(() => clean(sprout)); // 메시지 1개로는 브론즈 3이 끝이다
  assert.equal(clean(sprout, true).g, 15); // 검사 전에 올라온 카드는 그대로 둔다
  assert.equal(clean({ ...sprout, g: 0 }).g, 0);
  assert.equal(clean({ ...sprout, gs: { n: 1, run: 1, avg: 1, tpm: 1 } }).g, 0);
  assert.throws(() => clean({ ...sprout, gs: { n: 60, run: 1, avg: 60, tpm: 1 }, v: { ...sprout.v, n: 60, avg: 60 } })); // 새싹은 50개 미만
  const r = sort([issue(30, 'x', form(sprout)), issue(26, 'y', form(sprout))]);
  assert.deepEqual([r.cards.map(c => c.name), r.broken], [['y'], [30]]);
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
  assert.match(a, gallery().free ? /connect-src https:\/\/[\w.-]+\/;/ : /connect-src 'none'/); assert.ok(a.includes('/plugins/year-in-review/skills/')); assert.match(b, /connect-src https:\/\/api\.x\/;/);
  assert.ok(!b.includes('SECRET')); for (const h of [a, b]) assert.ok(!/\{\{|<!--\/?(api|github)-->|\/\*(SHARED|FONT)\*\//.test(h));
});

test('기록을 세어 결산 페이지를 만든다', async () => {
  const home = mkdtempSync(join(tmpdir(), 'cats-')), year = new Date().getMonth() ? new Date().getFullYear() : new Date().getFullYear() - 1, at = `${year}-03-02T03:00:00.000Z`;
  const save = (dir, name, lines) => { const d = join(home, ...dir); mkdirSync(d, { recursive: true }); writeFileSync(join(d, name), lines.map(x => JSON.stringify(x)).join('\n')) };
  mkdirSync(join(home, 'Downloads'));
  save(['.claude', 'projects', 'p'], 's.jsonl', [
    { type: 'user', uuid: 'u1', sessionId: 's', timestamp: at, cwd: home, message: { content: '비밀 이야기' } },
    { type: 'assistant', uuid: 'a1', sessionId: 's', timestamp: at, message: { id: 'm1', model: 'claude-opus-4-5', usage: { output_tokens: 10 }, content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'cd x && cat a.txt' } }] } },
    // 한 시간 뒤, 사람이 자리를 비운 사이에 돌아간 도구
    { type: 'assistant', uuid: 'a2', sessionId: 's', timestamp: `${year}-03-02T04:00:00.000Z`, message: { id: 'm2', model: 'claude-opus-4-5', usage: { output_tokens: 10 }, content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'cd x; npm run test 2>&1 | tail' } }, { type: 'tool_use', id: 't3', name: 'Write', input: { file_path: 'C:/비밀 이야기.md' } }, { type: 'tool_use', id: 't4', name: 'Edit', input: { file_path: 'a.js' } }] } }]);
  // 지워진 대화: 터미널 입력 기록에만 남아 있다
  save(['.claude'], 'history.jsonl', [{ display: '비밀 이야기 옛날', timestamp: Date.parse(`${year}-02-02T03:00:00Z`), project: home, sessionId: 'gone' }, { display: '비밀 이야기', timestamp: Date.parse(at), project: home, sessionId: 's' }]);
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
  assert.deepEqual([d.prompts, d.by], [5, { claude: 2, codex: 1, kiro: 2 }]);
  assert.deepEqual(Object.fromEntries(d.tools), { '명령 실행': 4, '파일 읽기·검색': 2, '파일 쓰기·수정': 2 });
  assert.deepEqual([d.old, d.away, d.check, d.doc], [1, 3, 1, 1]);
});

test('되살린 메시지는 평균에서 빠지고, 주말에 쉬어도 연속은 이어진다', () => {
  const t = readFileSync(join(import.meta.dirname, '../plugins/year-in-review/skills/year-in-review/scripts/template.html'), 'utf8');
  const stats = new Function('document', 'getSelection', t.slice(t.indexOf('const $='), t.indexOf('// 여기까지 갤러리 페이지와 같이 쓴다')) + ';return stats')({ documentElement: { dataset: { lang: 'ko' } }, getElementById: () => ({ textContent: '{}' }) });
  // 2026-03-02 는 월요일. 두 주를 평일만 쓰고, 그다음 주는 화요일에 다시 쓴다
  const on = (l, commits = {}) => stats({ year: 2026, days: Object.fromEntries(l.map(x => [`2026-03-${String(x).padStart(2, '0')}`, 20])), commits, seen: [], prompts: 200, out: 1000, cache: 0, sessions: 2, busy: 1, top: 200, hours: Array(24).fill(0), dow: Array(7).fill(0), by: { claude: 200 }, models: [['Opus 4.5', 1000]], tools: [['명령 실행', 500]], old: 100, clock: 500, away: 100, check: 200, doc: 0 });
  const s = on([2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 17]);
  assert.deepEqual([s.best, s.run, s.tpm, s.opm, s.away, s.chk, s.doc], [5, 10, 5, 10, .2, .4, 0]);
  // 커밋 평균은 커밋한 날로만 나누고, 커밋한 날이 열흘이 안 되면 세지 않는다
  const com = n => on([2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 17, 18, 19], Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-04-${i + 10}`, 12]))).cpc; assert.deepEqual([com(10), com(9)], [12, 0]);
  assert.equal(on([2, 3, 4, 5, 6, 7, 8, 9]).run, 8); // 주말에 쓰면 그날도 센다
});

test('특징 세 줄은 다른 계열에서 먼저 고르고, 튀는 습관이 없으면 국밥이 된다', () => {
  const t = readFileSync(join(import.meta.dirname, '../plugins/year-in-review/skills/year-in-review/scripts/template.html'), 'utf8');
  const { stats, toCard, TY } = new Function('document', 'getSelection', t.slice(t.indexOf('const $='), t.indexOf('// 여기까지 갤러리 페이지와 같이 쓴다')) + ';return{stats,toCard,TY}')({ documentElement: { dataset: { lang: 'ko' } }, getElementById: () => ({ textContent: '{}' }) });
  const days = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2026-03-${String(i * 2 + 1).padStart(2, '0')}`, 20])), h = o => Array.from({ length: 24 }, (_, i) => o[i] ?? 0);
  const on = x => stats({ year: 2026, days, commits: {}, seen: [], prompts: 240, out: 1000, cache: 0, sessions: 12, busy: 3, top: 80, hours: h({ 10: 60, 11: 60, 14: 60, 15: 60 }), dow: [40, 40, 40, 40, 40, 20, 20], by: { claude: 240 }, models: [['Opus 4.5', 1000]], tools: [['명령 실행', 300], ['파일 읽기·검색', 200], ['기타', 500]], ...x });
  const soup = on({}); assert.equal(soup.type, 'soup'); assert.deepEqual(Object.keys(toCard(soup, 2026).v).length, new Set(Object.keys(toCard(soup, 2026).v)).size);
  // 밤, 주말, 월요일(모두 시간대)이 튀어도 다른 계열이 먼저 나오고, 남는 자리에만 같은 계열이 들어간다
  const s = on({ hours: h({ 23: 110, 22: 50, 14: 80 }), dow: [90, 10, 10, 10, 10, 55, 55], busy: 14, turn: 6 }), score = k => TY[k][2](s);
  assert.equal(s.type, 'night'); assert.ok(score('weekend') > score('click')); assert.deepEqual(s.tr, ['click', 'multi', 'weekend']);
  for (const x of [s, soup]) assert.equal(clean(JSON.parse(JSON.stringify(toCard(x, 2026)))).g, x.gr.i); // 갤러리가 다시 센 등급이 결산 페이지와 같다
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
