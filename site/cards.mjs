// 이슈에 적힌 카드 값을 검사한다. 누구나 고칠 수 있는 값이라, 종류마다 정해진 숫자만 골라 담고 나머지는 버린다
const R = [0, 1], I = [0, 1e6];
const VAL = { streak: ['best', I], night: ['night', R], early: ['early', R], lunch: ['lunch', R], off: ['off', R], weekend: ['we', R], multi: ['busy', I], focus: ['top', R], burst: ['burst', [0, 1e4]], chat: ['avg', I], research: ['res', R], terminal: ['cmd', R], craft: ['edit', R], link: ['mcp', R], lead: ['agn', I], newbie: ['n', I], surf: ['web', R], marathon: ['per', I], commit: ['cpd', [0, 1e4]], monday: ['mon', R], writer: ['opm', [0, 1e8]], gap: ['gap', [0, 366]], duo: ['duo', R], mix: ['mix', R] };
const bad = () => { throw new Error('bad card') }, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const num = (v, [lo, hi]) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 1e4) / 1e4 : bad();

export function clean(c) {
  if (!c || typeof c !== 'object' || !own(VAL, c.type) || !Array.isArray(c.tr) || c.tr.length !== 3 || new Set([...c.tr, c.type]).size !== 4 || !c.tr.every(t => t !== 'newbie' && own(VAL, t)) || !c.v || typeof c.v !== 'object') bad();
  const v = {}, take = ([k, range]) => { v[k] = num(c.v[k], range) };
  take(VAL[c.type]);
  for (const t of c.tr) { take(t === 'burst' ? ['max', I] : VAL[t]); if (t === 'burst' && c.v.burst != null) take(VAL.burst); if (t === 'lead' && c.v.ag != null) take(['ag', [0, 1e4]]) }
  const g = num(c.g, [0, 15]), year = num(c.year, [2025, 2100]);
  if (!Number.isInteger(g) || !Number.isInteger(year)) bad();
  return { type: c.type, tr: [...c.tr], act: num(c.act, [1, 366]), g, year, v };
}

// 열려 있는 이슈가 곧 갤러리 목록이다. 한 사람에 가장 새것 한 장만 남기고, 예전 것과 읽을 수 없는 것은 따로 돌려준다
export function sort(issues) {
  const cards = [], old = [], broken = [], seen = new Set;
  for (const i of [...issues].sort((a, b) => b.number - a.number)) {
    if (i.pull_request || i.user?.type !== 'User') continue;
    let card; try { card = clean(JSON.parse((i.body || '').slice(0, 4000).match(/\{[^]*\}/)[0])) } catch { broken.push(i.number); continue }
    if (seen.has(i.user.login)) { old.push(i.number); continue }
    seen.add(i.user.login); cards.push({ name: i.user.login, card, at: Date.parse(i.created_at), number: i.number, told: i.labels.some(l => l.name === 'posted') });
  }
  return { cards, old, broken };
}

// 커스텀 그림은 GitHub 아이디에 묶여 있다. 카드를 올린 사람 것만 골라 붙이고, 맨 앞 그림이 갤러리에 먼저 보인다
export function dress(cards, people, read) {
  const mine = n => own(people, n) ? people[n] : [];
  return { cards: cards.map(({ name, card, at }) => ({ name, card, at, ...(mine(name).length && { art: mine(name)[0], arts: mine(name) }) })), arts: cards.flatMap(c => mine(c.name)).map(read) };
}
