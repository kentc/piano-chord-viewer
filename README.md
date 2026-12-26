# 피아노 코드 뷰어

악보의 코드 이름을 터치하면 피아노 건반이 뜨는 홈 화면 앱(PWA)입니다. 빌드 과정 없이 정적 파일만으로 동작합니다.

- 이 저장소에는 **앱 틀만** 있습니다. 악보와 가사는 올리지 마세요. 곡 파일은 폰에서 직접 불러와 폰 안(IndexedDB)에만 저장됩니다.
- 화면 녹화로 곡 추가: `reader.js`가 폰 안에서 녹화를 재생하며 악보를 이어 붙이고 코드 이름과 위치를 읽습니다. 녹화는 밖으로 전송되지 않습니다. 1180x2556 비율의 세로 녹화 기준입니다.
- 제목과 가수 이름 읽기: `ocr/`의 [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0)와 영어 학습 데이터. 영어 제목만 읽습니다.
- 글꼴 Figtree: SIL Open Font License (`fonts/LICENSE.txt`)
