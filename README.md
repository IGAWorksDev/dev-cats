# 2026 개발자 고양이

[English](README.en.md)

Claude Code, Codex, Kiro를 쓴 기록으로 내 고양이를 뽑는 연말 결산이에요.

![움직이는 고양이 카드 여섯 장](site/og.gif)

올해 얼마나 썼는지 정리한 결산 페이지와, 사용 습관으로 정해지는 고양이 카드가 나와요. 고양이는 41가지, 털은 8가지예요.

**[갤러리 구경하기](https://igaworksdev.github.io/dev-cats/)** 설치하지 않아도 거기서 나만의 고양이를 만들어 슬랙 이모지로 받을 수 있어요.

## 설치

Node.js가 있어야 해요.

Claude Code 대화창에 한 줄씩 넣어주세요.

```
/plugin marketplace add IGAWorksDev/dev-cats
/plugin install year-in-review@dev-cats
```

Codex는 터미널에 넣어주세요.

```
codex plugin marketplace add IGAWorksDev/dev-cats
codex plugin add year-in-review@dev-cats
```

새로 열고 "연말 결산 해줘"라고 하면 결산 페이지가 브라우저로 열려요.

Kiro는 플러그인 없이 터미널에 두 줄을 넣으면 결산 페이지가 바로 열려요. Claude Code나 Codex도 설치하기 싫으면 이렇게 돌려도 돼요.

```
git clone https://github.com/IGAWorksDev/dev-cats
node dev-cats/plugins/year-in-review/skills/year-in-review/scripts/year-in-review.js
```

어느 쪽으로 돌려도 Claude Code, Codex, Kiro CLI 기록을 모두 합쳐서 세요.

## 무엇을 읽고 무엇이 나가나요

- **읽는 것**: 내 PC의 `~/.claude`, `~/.codex`, `~/.kiro`와 Kiro CLI 데이터 폴더에 남은 기록, 작업한 폴더의 깃 커밋 날짜예요. 읽기만 하고 고치지 않아요.
- **만드는 것**: 다운로드 폴더에 HTML 파일 하나를 만들어요. 날짜별 개수, 모델, 도구 종류만 들어가고 대화 내용, 커밋 제목, 프로젝트 이름은 넣지 않아요.
- **나가는 것**: 기록과 숫자는 나가지 않아요. 결산 페이지는 갤러리 말고는 인터넷 연결이 막혀 있고, 갤러리에 올릴 때만 카드 값이 나가요. 히든 코드를 넣으면 갤러리에서 잠긴 그림을 받아 와 내 PC에서 열어요. 코드는 보내지 않아요.
- **방문 수**: 몇 명이 결산을 만들어 보고 갤러리를 보는지 세려고, 결산 페이지·결산 링크·갤러리를 열 때 갤러리 서버에 한 번 알려요. 보내는 것은 이 브라우저의 무작위 번호와 페이지 종류, 결산 페이지라면 결산 파일마다 붙는 무작위 번호와 쓴 도구 종류(Claude Code, Codex, Kiro)뿐이에요. 이름, 기록, 숫자, 고양이는 보내지 않고, 서버는 날짜별 개수만 남겨요.
- **결산 링크**: **결산 링크 복사**를 누르면 결산 페이지의 숫자를 주소의 `#` 뒤에 담은 링크가 복사돼요. 받은 사람 브라우저가 그 숫자로 바로 그리고, 서버로 보내거나 저장하지 않아요. 그래서 한번 보낸 링크는 취소할 수 없어요.

## 갤러리에 올리고 내리기

결산 페이지에서 **갤러리에 올리기**를 누르면 값이 채워진 GitHub 이슈 화면이 열려요. 맨 아래 초록 버튼을 누르면 몇 분 뒤 갤러리에 나와요. 이름은 GitHub 아이디이고 한 사람에 한 장이에요.

GitHub 계정이 없으면 **GitHub 없이 올리기**를 누르면 돼요. 이름은 "길고양이 27"처럼 자동으로 붙고 바로 갤러리에 나와요. 카드 값만 보내고, 도배를 막으려고 접속 주소를 알아볼 수 없게 바꿔서 하루만 보관해요. 내리기는 올린 브라우저의 결산 페이지에서 할 수 있어요. 거기서 안 되면 카드 번호를 [이슈](https://github.com/IGAWorksDev/dev-cats/issues)로 알려주세요.

GitHub으로 올렸다면 그 이슈를 닫으면 갤러리에서 내려가요. 이슈 자체는 닫힌 채로 남아요.

**히든 코드**를 받은 사람은 결산 페이지에 코드를 넣으면 내 커스텀 그림이 모두 열려요. 마음에 드는 한 장을 고르고 올리면 그 그림만 공개되고, 나머지는 잠긴 채로 있어요. 그림은 처음 올린 사람만 쓸 수 있어요. 이슈를 닫아도 거기 남은 값으로 그 그림은 열 수 있으니, 공개해도 되는 것만 올려주세요.

## 자주 묻는 것

**숫자가 생각보다 적어요.** Claude Code는 30일 넘게 쓰지 않은 대화를 지워요. 쓴 날은 커밋 날짜 같은 흔적으로 되살리지만, 메시지와 토큰은 남은 대화만 세요. Claude Code에 "기록 보관 기간(cleanupPeriodDays)을 400일로 늘려줘"라고 해두면 내년에는 1년 치가 나와요.

**Kiro를 쓰는데 토큰이 안 나와요.** Kiro는 기록에 토큰을 남기지 않아서 메시지와 도구 실행만 세요. Kiro CLI의 예전 대화까지 읽으려면 Node.js 22.13 이상이 필요해요.

**영어로 볼 수 있어요?** 브라우저 언어가 한국어가 아니면 영어로 나오고, 오른쪽 위 버튼으로 바꿀 수 있어요. 영어 갤러리 주소는 [dev-cats/en](https://igaworksdev.github.io/dev-cats/en/)이에요. 영어 문구는 [en.json](plugins/year-in-review/skills/year-in-review/scripts/en.json)에 모여 있어요.

**고양이와 등급은 어떻게 정해요?** 습관마다 점수를 매겨 가장 튀는 쪽이 내 고양이가 돼요. 기준은 [template.html](plugins/year-in-review/skills/year-in-review/scripts/template.html)의 `TY`와 `SC`에 있어요. 재미로 정한 거라 일을 잘했는지와는 상관없어요.

**우리 팀 갤러리를 따로 만들 수 있어요?** 이 저장소를 포크해서 [gallery.json](plugins/year-in-review/skills/year-in-review/scripts/gallery.json)의 주소를 바꾸고, `card`와 `posted` 라벨을 만들고, 포크에서 이슈와 Actions, GitHub Pages(GitHub Actions 방식)를 켜면 돼요.

## 라이선스

코드는 [MIT](LICENSE)예요. 글꼴은 [Black Han Sans](https://fonts.google.com/specimen/Black+Han+Sans)이고 [SIL Open Font License 1.1](licenses/BlackHanSans-OFL.txt)을 따라요.

IGAWorks에서 재미로 만들었어요. Anthropic, OpenAI, AWS의 공식 도구가 아니에요.
