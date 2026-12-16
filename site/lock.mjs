// 커스텀 그림을 한 장씩 따로 잠가 site/locked/ 에 둔다. 잠그지 않은 그림과 코드, 열쇠는 저장소 밖에 둔다
//   node site/lock.mjs <그림 폴더> <열쇠.json> [뺄 그림 이름 ...]
// 그림 폴더의 _people.json 은 {"이름": ["그림", ...]}. 열쇠.json 은 없으면 만들고, 있으면 예전 코드와 열쇠를 그대로 쓴다
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { seal, person } from './cards.mjs';

const [dir, file, ...skip] = process.argv.slice(2), out = join(import.meta.dirname, 'locked'), read = f => JSON.parse(readFileSync(f, 'utf8'));
if (!dir || !file) throw new Error('node site/lock.mjs <그림 폴더> <열쇠.json> [뺄 그림 이름 ...]');
const my = existsSync(file) ? read(file) : { people: {}, arts: {} }, index = {};
// 글자 32가지로 스무 자. 헷갈리는 I, L, O, U 는 쓰지 않는다
const code = () => 'CAT-' + [...randomBytes(20)].map(b => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b % 32]).join('').match(/.{5}/g).join('-');
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const [who, p] of Object.entries(read(join(dir, '_people.json')))) {
  const arts = (p.arts || p).filter(a => !skip.includes(a)); if (!arts.length) continue;
  my.people[who] ??= code();
  for (const a of arts) {
    const k = my.arts[a] ??= { id: randomBytes(5).toString('hex'), key: randomBytes(32).toString('base64url') };
    writeFileSync(join(out, k.id + '.bin'), seal(k.key, deflateRawSync(JSON.stringify({ ...read(join(dir, a + '.json')), id: k.id, who: '' }), { level: 9 })));
  }
  const { tag, key } = person(my.people[who]);
  index[tag] = seal(key, Buffer.from(JSON.stringify([who, ...arts.map(a => [my.arts[a].id, my.arts[a].key])]))).toString('base64');
}
writeFileSync(join(out, 'index.json'), JSON.stringify(Object.fromEntries(Object.entries(index).sort())) + '\n');
writeFileSync(file, JSON.stringify(my, null, 1) + '\n');
console.log(`${Object.keys(index).length}명 그림을 잠갔어요. 코드는 ${file} 에 있어요`);
