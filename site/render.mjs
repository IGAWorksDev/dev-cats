// 갤러리 페이지를 만든다. 고양이와 카드를 그리는 코드는 결산 페이지 것을 그대로 잘라 쓴다
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), read = f => readFileSync(join(root, f), 'utf8');
const SKILL = 'plugins/year-in-review/skills/year-in-review/scripts/';
export const gallery = () => JSON.parse(read(SKILL + 'gallery.json'));

// list 는 {cards, arts}. api 를 쓰는 갤러리는 페이지가 직접 불러오므로 넣지 않는다
export function render(g, market, list = null) {
  const t = read(SKILL + 'template.html'), cut = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('결산 페이지에서 찾지 못했어요: ' + a); return t.slice(i, j) };
  const { key, ...open } = g, json = v => JSON.stringify(v).replace(/</g, '\\u003c'); // 올리기 키는 공개 페이지에 넣지 않는다
  const [on, off] = g.api ? ['api', 'github'] : ['github', 'api'];
  const html = read('site/page.html')
    .replace(new RegExp(`<!--${off}-->[^]*?<!--/${off}-->\\n?`, 'g'), '').replace(new RegExp(`<!--/?${on}-->`, 'g'), '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => ({ ...open, market })[k] || '갤러리 관리자')
    .replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data:;connect-src ${g.api || "'none'"};form-action 'none';base-uri 'none'">`)
    .replace('"gal">null<', () => `"gal">${json(open)}<`).replace('"cards">null<', () => `"cards">${json(list)}<`)
    .replace('/*FONT*/', () => cut('/* Black Han Sans', '\n:root{')).replace('/*SHARED*/', () => cut('const $=', '// 여기까지 갤러리 페이지와 같이 쓴다'));
  if (key && html.includes(key)) throw new Error('올리기 키가 갤러리 페이지에 들어가면 안 된다');
  return html;
}
