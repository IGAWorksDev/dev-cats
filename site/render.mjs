// 갤러리 페이지를 만든다. 고양이와 카드를 그리는 코드는 결산 페이지 것을 그대로 잘라 쓴다
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), read = f => readFileSync(join(root, f), 'utf8');
const SKILL = 'plugins/year-in-review/skills/year-in-review/scripts/';
export const en = () => JSON.parse(read(SKILL + 'en.json'));
export const gallery = () => JSON.parse(read(SKILL + 'gallery.json'));

const json = v => JSON.stringify(v).replace(/</g, '\\u003c');

// 말마다 주소가 따로 있다. 한국어 주소는 브라우저 언어를 따르고, 영어 주소(en/)는 늘 영어다. 링크 미리보기는 주소마다 정해진 말로 나온다
// 결산 링크를 받은 사람이 여는 페이지. 결산 페이지에서 숫자만 뺀 것이고, 숫자는 주소의 # 뒤에서 읽는다. 연결은 방문 수를 세는 갤러리 서버로만 열어 둔다
export function viewer(g, lang = 'ko') {
  const t = read(SKILL + 'template.html'), { key, ...open } = g, KO = lang === 'ko', title = 'AI 코딩 결산', name = KO ? title : en()[title];
  return t.replace("connect-src 'none'", () => 'connect-src ' + (g.free || "'none'")).replace('"gal">null<', () => `"gal">${json(open)}<`).replace('"en">null<', () => `"en">${json(en())}<`).replace('<html lang="ko">', KO ? '<html lang="ko">' : '<html lang="en" data-lang="en">')
    .replace(`<title>${title}</title>`, () => `<title>${title}</title><meta name="robots" content="noindex"><meta property="og:title" content="${name}"><meta property="og:description" content="${KO ? 'AI 코딩 도구를 얼마나 썼는지, 어떤 고양이가 나왔는지 보세요.' : 'See how much AI coding it was, and which cat came out.'}"><meta property="og:image" content="${g.url}${KO ? 'og.png' : 'og-en.png'}"><meta name="twitter:card" content="summary_large_image">`);
}

// list 는 {cards, arts}. api 를 쓰는 갤러리는 페이지가 직접 불러오므로 넣지 않는다
export function render(g, market, list = null, lang = 'ko') {
  const t = read(SKILL + 'template.html'), cut = (a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('결산 페이지에서 찾지 못했어요: ' + a); return t.slice(i, j) };
  const { key, ...open } = g, KO = lang === 'ko', name_en = g.name_en || g.name, big = n => n?.replace(/^(\d{4}) /, '<small>$1</small>'); // 올리기 키는 공개 페이지에 넣지 않는다
  const [on, off] = g.api ? ['api', 'github'] : ['github', 'api'];
  const html = read('site/page.html')
    .replace(new RegExp(`<!--${off}-->[^]*?<!--/${off}-->\\n?`, 'g'), '').replace(new RegExp(`<!--/?${on}-->`, 'g'), '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => ({ ...open, market, dir: g.repo?.split('/')[1], name_en, title: big(g.name), title_en: big(name_en)?.replace(/"/g, '&quot;'), lang: KO ? ' ' : ' data-lang="en"', desc: KO ? 'Claude Code, Codex, Kiro를 쓴 기록으로 내 고양이를 뽑아보세요.' : 'Find the cat that codes just like you, from your Claude Code, Codex and Kiro history.', og_title: KO ? g.name : name_en, og_image: g.url + (KO ? 'og.png' : 'og-en.png'), og_url: g.url + (KO ? '' : 'en/') })[k] || '갤러리 관리자')
    .replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data:;connect-src ${g.api || g.free || "'none'"};form-action 'none';base-uri 'none'">`)
    .replace('"gal">null<', () => `"gal">${json(open)}<`).replace('"cards">null<', () => `"cards">${json(list)}<`).replace('"en">null<', () => `"en">${json(en())}<`)
    .replace('/*FONT*/', () => cut('/* Black Han Sans', '\n:root{')).replace('/*SHARED*/', () => cut('const $=', '// 여기까지 갤러리 페이지와 같이 쓴다'));
  if (key && html.includes(key)) throw new Error('올리기 키가 갤러리 페이지에 들어가면 안 된다');
  return html;
}
