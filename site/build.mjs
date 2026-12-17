// 공개 갤러리를 만든다
//   node site/build.mjs                 열려 있는 카드 이슈를 읽어 dist/index.html 만들기
//   node site/build.mjs --cards a.json  파일에 적힌 이슈 목록으로 만들어 보기
//   node site/build.mjs --reply         올린 사람에게 알리고, 예전 카드와 잘못된 카드 이슈를 닫기
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { render, viewer, gallery } from './render.mjs';
import { sort, dress, openArt } from './cards.mjs';

const root = join(import.meta.dirname, '..'), g = gallery(), arg = process.argv.slice(2);
const market = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')).name;
const api = async (path, method = 'GET', body) => {
  const r = await fetch(`https://api.github.com/repos/${g.repo}/${path}`, { method, body: body && JSON.stringify(body), headers: { accept: 'application/vnd.github+json', 'user-agent': 'dev-cats', ...(process.env.GITHUB_TOKEN && { authorization: 'Bearer ' + process.env.GITHUB_TOKEN }) } });
  if (!r.ok) throw new Error(`GitHub ${method} ${path}: ${r.status}`);
  return r.json();
};

if (arg[0] === '--reply') {
  const { cards, old, broken, owner, en } = JSON.parse(readFileSync(join(root, 'result.json'), 'utf8'));
  const say = (n, body) => api(`issues/${n}/comments`, 'POST', { body }), close = (n, why) => api(`issues/${n}`, 'PATCH', { state: 'closed', state_reason: why });
  for (const c of cards.filter(c => !c.told)) {
    await say(c.number, en.includes(c.number) ? `Your cat is in the gallery. ${g.url}en/#${c.name}\n\nClose this issue to remove it. Posting again replaces your card.` : `갤러리에 올라갔어요. ${g.url}#${c.name}\n\n이 이슈를 닫으면 갤러리에서 내려가요. 다시 올리면 새 카드로 바뀌어요.`);
    await api(`issues/${c.number}/labels`, 'POST', { labels: ['posted'] });
  }
  // 커스텀이 처음 올라간 이슈에 주인 표시를 남긴다
  for (const c of cards.filter(c => c.won && owner[c.won] !== c.name)) await api(`issues/${c.number}/labels`, 'POST', { labels: ['art-' + c.won] });
  for (const n of old) await close(n, 'completed');
  for (const n of broken) { await say(n, en.includes(n) ? 'Could not read the card values. Press **Post to gallery** on your page again and leave the filled-in values as they are.' : '카드 값을 읽지 못했어요. 결산 페이지에서 **갤러리에 올리기**를 다시 누르고, 채워진 값은 그대로 둔 채 올려주세요.'); await close(n, 'not_planned') }
} else {
  let issues = [];
  if (arg[0] === '--cards') issues = JSON.parse(readFileSync(arg[1], 'utf8'));
  else for (let p = 1, l; !l || l.length === 100; p++) issues.push(...l = await api(`issues?labels=card&state=all&per_page=100&page=${p}`));
  const r = sort(issues), out = join(root, 'dist'), custom = id => JSON.parse(readFileSync(join(root, 'site/customs', id + '.json'), 'utf8'));
  const locked = join(root, 'site/locked'), unlock = (id, key) => openArt(key, readFileSync(join(locked, id + '.bin')));
  const list = dress(r.cards, custom('_people'), custom, unlock, r.owner), tags = custom('_tags');
  for (const c of list.cards) if (Object.hasOwn(tags, c.name)) c.tag = tags[c.name]; // 커스텀 자리에 붙는 글자. 갤러리 구멍을 찾아준 사람 등
  for (const [dir, lang] of [['', 'ko'], ['en/', 'en']]) {
    mkdirSync(join(out, dir, 'r'), { recursive: true });
    writeFileSync(join(out, dir, 'r/index.html'), viewer(g, lang));
    writeFileSync(join(out, dir, 'index.html'), render(g, market, list, lang));
  }
  cpSync(locked, join(out, 'c'), { recursive: true }); // 결산 페이지가 코드를 넣을 때만 여기서 받아 간다
  for (const f of ['og.png', 'og-en.png']) copyFileSync(join(root, 'site', f), join(out, f));
  writeFileSync(join(root, 'result.json'), JSON.stringify(r));
  console.log(`카드 ${r.cards.length}장, 예전 카드 ${r.old.length}장, 읽지 못한 카드 ${r.broken.length}장`);
}
