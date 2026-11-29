// 自动注册本目录下所有章节文件 chNN.js(require.context，rspack 支持)。
// 章节代理只需新建自己的 chNN.js 并调用 shots([...])，无需改这里。
const ctx = require.context('./', false, /^\.\/ch\d+\.js$/);
ctx.keys().forEach((k) => ctx(k));

export {};
