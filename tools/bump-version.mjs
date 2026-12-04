// 버전 올리기: node tools/bump-version.mjs 2.17.1
// js/version.js(앱이 읽는 값)와 sw.js의 CACHE 이름(iPhone에 새 버전을 받게 하는 값)을 한 번에 바꿈
import fs from "node:fs";
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || "")) { console.error("사용법: node tools/bump-version.mjs 2.17.1"); process.exit(1); }
const sub = (file, re, to) => { const s = fs.readFileSync(file, "utf8"); if (!re.test(s)) throw new Error(`${file}: 버전 자리를 찾지 못함`); fs.writeFileSync(file, s.replace(re, to)); };
sub("js/version.js", /APP_VERSION = "[\d.]+"/, `APP_VERSION = "${v}"`);
sub("sw.js", /const CACHE = "fretlab-v[\d.]+"/, `const CACHE = "fretlab-v${v}"`);
console.log(`버전 ${v}: js/version.js · sw.js 반영. README에 변경 내용만 적으면 됨`);
