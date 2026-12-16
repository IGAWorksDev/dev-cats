import { createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

// 이슈에 적힌 카드 값을 검사한다. 누구나 고칠 수 있는 값이라, 종류마다 정해진 숫자만 골라 담고 나머지는 버린다
const R = [0, 1], I = [0, 1e6];
const VAL = { streak: ['best', I], night: ['night', R], early: ['early', R], lunch: ['lunch', R], off: ['off', R], weekend: ['we', R], multi: ['busy', I], focus: ['top', R], burst: ['burst', [0, 1e4]], chat: ['avg', I], research: ['res', R], terminal: ['cmd', R], craft: ['edit', R], link: ['mcp', R], lead: ['agn', I], newbie: ['n', I], surf: ['web', R], marathon: ['per', I], commit: ['cpc', [0, 1e4]], monday: ['mon', R], writer: ['opm', [0, 1e8]], gap: ['gap', [0, 366]], duo: ['duo', R], mix: ['mix', R], snail: ['away', R], bridge: ['chk', R], scribe: ['doc', R], click: ['turn', I], soup: null };
const bad = () => { throw new Error('bad card') }, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const num = (v, [lo, hi]) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 1e4) / 1e4 : bad();

export function clean(c) {
  if (!c || typeof c !== 'object' || !own(VAL, c.type) || !Array.isArray(c.tr) || c.tr.length !== 3 || new Set([...c.tr, c.type]).size !== 4 || !c.tr.every(t => VAL[t] && t !== 'newbie' && own(VAL, t)) || !c.v || typeof c.v !== 'object') bad();
  const v = {}, take = ([k, range]) => { if (k === 'cpc' && c.v.cpc == null) k = 'cpd'; v[k] = num(c.v[k], range) }; // 1.9.0 까지는 커밋 평균을 cpd 로 적었다
  if (VAL[c.type]) take(VAL[c.type]); // 국밥은 튀는 습관이 없어서 값도 없다
  for (const t of c.tr) { take(t === 'burst' ? ['max', I] : VAL[t]); if (t === 'burst' && c.v.burst != null) take(VAL.burst); if (t === 'lead' && c.v.ag != null) take(['ag', [0, 1e4]]) }
  const g = num(c.g, [0, 15]), year = num(c.year, [2025, 2100]);
  if (!Number.isInteger(g) || !Number.isInteger(year)) bad();
  return { type: c.type, tr: [...c.tr], act: num(c.act, [1, 366]), g, year, v };
}

// 커스텀을 올리면 카드 값에 art: [그림 번호, 그 그림의 열쇠] 가 같이 온다. 모양이 다르면 없는 셈 친다
const ART = a => Array.isArray(a) && a.length === 2 && /^[0-9a-f]{10}$/.test(a[0]) && /^[\w-]{43}$/.test(a[1]) ? { id: a[0], key: a[1] } : null;

// 잠긴 파일: 앞 12바이트 iv, 뒤 16바이트 확인값. iv 는 열쇠와 내용으로 정해서 같은 그림이면 파일이 바뀌지 않는다
const sha = (...x) => { const h = createHash('sha256'); x.forEach(v => h.update(v)); return h.digest() };
export function seal(key, data) {
  const k = Buffer.from(key, 'base64url'), iv = sha(k, data).subarray(0, 12), c = createCipheriv('aes-256-gcm', k, iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}
export function unseal(key, buf) {
  const c = createDecipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), buf.subarray(0, 12), { authTagLength: 16 });
  c.setAuthTag(buf.subarray(-16)); return Buffer.concat([c.update(buf.subarray(12, -16)), c.final()]);
}
export const openArt = (key, buf) => JSON.parse(inflateRawSync(unseal(key, buf), { maxOutputLength: 2e6 }));
// 사람마다 받은 코드에서 찾는 이름과 열쇠를 만든다. 결산 페이지의 uncode 와 같아야 한다
export function person(code) { const c = code.toUpperCase().replace(/[^0-9A-Z]/g, ''); return { tag: sha('tag:' + c).toString('hex').slice(0, 20), key: sha('key:' + c).toString('base64url') } }

// 열려 있는 이슈가 곧 갤러리 목록이다. 닫힌 이슈는 커스텀의 주인을 알아볼 때만 본다. 한 사람에 가장 새것 한 장만 남기고, 예전 것과 읽을 수 없는 것은 따로 돌려준다
export function sort(issues) {
  const cards = [], old = [], broken = [], en = [], seen = new Set, owner = {};
  // art-번호 라벨은 처음 올라간 이슈에 이 저장소만 붙일 수 있다. 그 이슈를 쓴 사람이 주인이다
  for (const i of issues) for (const l of i.labels) { const id = l.name.match(/^art-([0-9a-f]{10})$/)?.[1]; if (id) owner[id] = i.user?.login }
  for (const i of [...issues].sort((a, b) => b.number - a.number)) {
    if (i.state === 'closed' || i.pull_request || i.user?.type !== 'User') continue;
    if (/^### Card values/m.test(i.body || '')) en.push(i.number); // 영어 화면에서 올린 이슈에는 영어로 답한다
    let card, art; try { const j = JSON.parse((i.body || '').slice(0, 4000).match(/\{[^]*\}/)[0]); card = clean(j); art = ART(j.art) } catch { broken.push(i.number); continue }
    if (seen.has(i.user.login)) { old.push(i.number); continue }
    seen.add(i.user.login); cards.push({ name: i.user.login, card, at: Date.parse(i.created_at), number: i.number, art, told: i.labels.some(l => l.name === 'posted') });
  }
  return { cards, old, broken, owner, en };
}

// 커스텀 그림을 카드에 붙인다. 본인이 골라 올린 잠긴 그림이 맨 앞이고, people 에 적힌 그림이 뒤에 붙는다
// 잠긴 그림은 열쇠가 맞아야 열리고, 처음 올린 사람만 쓸 수 있다. 쓴 그림은 card.won 에 적어 둔다
export function dress(cards, people, read, unlock = () => null, owner = {}) {
  const got = {}, first = { ...owner };
  for (const c of [...cards].sort((a, b) => a.number - b.number)) {
    if (!c.art || own(first, c.art.id) && first[c.art.id] !== c.name) continue;
    try { const a = unlock(c.art.id, c.art.key); if (a?.id === c.art.id) { got[c.name] = a; first[a.id] = c.name; c.won = a.id } } catch {}
  }
  const open = n => own(got, n) ? [got[n]] : [], mine = n => [...open(n).map(a => a.id), ...own(people, n) ? people[n] : []];
  return { cards: cards.map(({ name, card, at }) => ({ name, card, at, ...(mine(name).length && { art: mine(name)[0], arts: mine(name) }) })), arts: cards.flatMap(c => [...open(c.name), ...(own(people, c.name) ? people[c.name] : []).map(read)]) };
}
