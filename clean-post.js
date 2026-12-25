const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'source', '_posts', '我的第一篇文章.md');
let content = fs.readFileSync(filePath, 'utf8');

// 删除零宽空格和 BOM
content = content.replace(/\u200B/g, '').replace(/\uFEFF/g, '');

// 把开头重复的 --- 合并成一行
content = content.replace(/^---\r?\n---\r?\n/, '---\n');

// 以 UTF-8 无 BOM 写回
fs.writeFileSync(filePath, content, 'utf8');
console.log('清理完成');