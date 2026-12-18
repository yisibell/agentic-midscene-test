import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const report = 'pages/index.html';
const workflow = '.github/workflows/midscene-pages.yml';
const git = (...args) => execFileSync('git', args, {
  cwd, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'],
}).trim();

function publish() {
  if (git('branch', '--show-current') !== 'main') {
    throw new Error('请切换到 main 分支后发布。');
  }

  git('fetch', 'origin', 'main');
  const remote = git('rev-parse', 'FETCH_HEAD');
  if (git('rev-list', '--count', `HEAD..${remote}`) !== '0') {
    throw new Error('本地 main 落后于远程，请先同步后再发布。');
  }

  // A previous push may have failed. Retry report commits without pushing unrelated work.
  const pending = git('log', '--format=', '--name-only', '-m', `${remote}..HEAD`);
  if (pending.split(/\r?\n/).some(path => path && path !== report && path !== workflow)) {
    throw new Error('main 有其他尚未推送的提交，请先单独处理这些提交。');
  }

  execFileSync(process.execPath, ['scripts/prepare-report.mjs'], { cwd, stdio: 'inherit' });
  const files = [report];
  if (!git('ls-tree', '--name-only', 'HEAD', '--', workflow)) files.push(workflow);
  git('add', '--', ...files);
  if (git('diff', '--cached', '--name-only', '--', ...files)) {
    git('commit', '--only', '-m', 'docs: publish latest Midscene report', '--', ...files);
  }
  if (git('rev-parse', 'HEAD') === remote) {
    console.log('远程报告已是最新，无需推送。');
    return;
  }
  git('push', 'origin', 'HEAD:refs/heads/main');
  console.log('已推送报告，请在 GitHub Actions 查看 Pages 部署结果。');
}

try {
  publish();
} catch (error) {
  console.error('发布失败。', error.message);
  process.exitCode = 1;
}
