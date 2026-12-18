import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import minimist from 'minimist';

async function latestReport() {
  const dir = new URL('../midscene_run/report/', import.meta.url);
  const entries = await readdir(dir, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  // Midscene embeds the run start time as YYYYMMDDHHmmss in each filename.
  const latest = entries
    .filter((entry) => entry.isFile() && /^midscene-e2e-\d{14}-[\w-]+\.html$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .at(-1);
  if (!latest) throw new Error('没有找到 Midscene 报告，请先运行 pnpm test。');
  return fileURLToPath(new URL(latest, dir));
}

const usage = '用法：pnpm report:prepare [报告文件路径 | --file <路径> | -f <路径>]';
const args = minimist(process.argv.slice(2), {
  string: ['_', 'file'],
  boolean: ['help'],
  alias: { file: 'f', help: 'h' },
  unknown(arg) {
    if (arg.startsWith('-')) {
      console.error(`未知选项：${arg}\n${usage}`);
      process.exit(1);
    }
    return true;
  },
});
if (args.help) {
  console.log(usage);
  process.exit(0);
}

const files = args._.concat(args.file ?? []);
const [file] = files;
if (files.length > 1 || (file !== undefined && extname(file).toLowerCase() !== '.html')) {
  console.error(usage);
  process.exit(1);
}

const source = file ?? await latestReport();
console.log('使用报告：', source);
const html = await readFile(source, 'utf8');
if (!html.includes('<title>Report - Midscene.js</title>') || !html.includes('</html>')) {
  throw new Error('请选择 Midscene 生成的完整 HTML 报告。');
}

const pages = new URL('../pages/', import.meta.url);
await mkdir(pages, { recursive: true });
await writeFile(new URL('index.html', pages), html, 'utf8');
console.log('已准备 pages/index.html，尚未发布。提交前请检查截图、输入内容和日志是否可以公开。');
