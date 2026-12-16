// 갤러리 페이지를 만든다. 고양이와 카드를 그리는 코드는 결산 페이지 것을 그대로 잘라 쓴다
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), read = f => readFileSync(join(root, f), 'utf8');
const SKILL = 'plugins/year-in-review/skills/year-in-review/scripts/';
export const gallery = () => JSON.parse(read(SKILL + 'gallery.json'));

// 결산 링크를 받은 사람이 여는 페이지. 결산 페이지에서 숫자만 뺀 것이고, 숫자는 주소의 # 뒤에서 읽는다
export function viewer(g) {
  const t = read(SKILL + 'template.html'), { key, ...open } = g, title = 'AI 코딩 결산';
  return t.replace('"gal">null<', () => `"gal">${JSON.stringify(open).replace(/</g, '\\u003c')}<`)
    .replace(`<title>${title}</title>`, () => `<title>${title}</title><meta name="robots" content="noindex"><meta property="og:title" content="${title}"><meta property="og:description" content="Claude Code와 Codex를 얼마나 썼는지, 어떤 고양이가 나왔는지 보세요."><meta property="og:image" content="${g.url}og.png"><meta name="twitter:card" content="summary_large_image">`);
}

// list 는 {cards, arts}. api 를 쓰는 갤러리는 페이지가 직접 불러오므로 넣지 않는다
export function render(g, market, list = null) {
  const t = read(SKILL + 'template.html'), cut = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('결산 페이지에서 찾지 못했어요: ' + a); return t.slice(i, j) };
  const { key, ...open } = g, json = v => JSON.stringify(v).replace(/</g, '\\u003c'); // 올리기 키는 공개 페이지에 넣지 않는다
  const [on, off] = g.api ? ['api', 'github'] : ['github', 'api'];
  const html = read('site/page.html')
    .replace(new RegExp(`<!--${off}-->[^]*?<!--/${off}-->\\n?`, 'g'), '').replace(new RegExp(`<!--/?${on}-->`, 'g'), '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => ({ ...open, market, title: g.name?.replace(/^(\d{4}) /, '<small>$1</small>') })[k] || '갤러리 관리자')
    .replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data:;connect-src ${g.api || "'none'"};form-action 'none';base-uri 'none'">`)
    .replace('"gal">null<', () => `"gal">${json(open)}<`).replace('"cards">null<', () => `"cards">${json(list)}<`)
    .replace('/*FONT*/', () => cut('/* Black Han Sans', '\n:root{')).replace('/*SHARED*/', () => cut('const $=', '// 여기까지 갤러리 페이지와 같이 쓴다'));
  if (key && html.includes(key)) throw new Error('올리기 키가 갤러리 페이지에 들어가면 안 된다');
  return html;
}
