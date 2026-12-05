// P149 CLEAN-6: the offline Cognitive Complexity rule scores the SonarSource white-paper examples exactly.
"use strict";
const path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const DEV =
  process.env.SIMIDE_DEVTOOLS ||
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library/Application Support/SimIDE/devtools")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir(), "SimIDE/devtools")
      : path.join(os.homedir(), ".simide/devtools"));
let Linter;
try {
  Linter = createRequire(path.join(DEV, "package.json"))("eslint").Linter;
} catch (e) {
  console.log("SKIP cognitive complexity: devtools missing");
  process.exit(0);
}
const rule = require("../tools/eslint_rules/cognitive_complexity.js");
const linter = new Linter({ configType: "flat" });
const scoreOf = (code) => {
  const msgs = linter.verify(code, [
    {
      plugins: { s: { rules: { cc: rule } } },
      languageOptions: { ecmaVersion: 2022, sourceType: "script" },
      rules: { "s/cc": ["error", { max: 0 }] },
    },
  ]);
  const m = msgs.find((x) => x.ruleId === "s/cc");
  return m ? +m.message.match(/of (\d+)/)[1] : 0;
};
const cases = [
  // white paper: sumOfPrimes = 7 (for +1, for +2, if +3, labelled continue +1)
  ["function sumOfPrimes(max){let t=0;OUT:for(let i=1;i<=max;++i){for(let j=2;j<i;++j){if(i%j==0){continue OUT;}}t+=i;}return t;}", 7],
  // white paper: getWords = 1 (switch counts once, cases free)
  ["function getWords(n){switch(n){case 1:return 'one';case 2:return 'a couple';default:return 'lots';}}", 1],
  // if / else if / else = 3; mixed logical a && b || c = 2
  ["function f(a,b,c){if(a){}else if(b){}else{} return a&&b||c;}", 5],
  // callback adds nesting: forEach(x => { if (x) … }) = if at nesting 1 → 2
  ["function g(arr){arr.forEach(x=>{if(x){}});}", 2],
];
let bad = 0;
for (const [code, want] of cases) {
  const got = scoreOf(code);
  if (got !== want) {
    bad++;
    console.log("FAIL", want, got, code);
  }
}
if (bad) process.exit(1);
console.log("cognitive complexity rule OK (" + cases.length + " cases)");
