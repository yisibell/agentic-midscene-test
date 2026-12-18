# agentic-midscene-test

这是参考 `midscene-example` TodoMVC Test Runner 用例的 Web 版 Midscene Test 项目。直接使用 Playwright 的示例请看 [playwright-demo](https://github.com/web-infra-dev/midscene-example/tree/main/playwright-demo)。

如果创建时跳过安装，执行 `pnpm install --ignore-workspace`。安装后会自动生成 `midscene-node-spec.web.md`；若禁用了安装脚本，手动执行 `pnpm run nodes`。复制 `.env.example` 为 `.env`，按[模型配置指南](https://www.midscenejs.com/model-api-setup.html)配置模型。

配置后，在项目目录执行 `pnpm exec midscene-test model verify`，检查模型连接和 Midscene 兼容性。这一步不需要浏览器或设备；若检查失败，请先参考[模型调试与可观测性](https://www.midscenejs.com/model-debugging-observability.html)排查，再运行测试。

首次运行前执行 `pnpm exec playwright install chromium` 安装 Chromium。

`cases/todo.yaml` 使用在线 React TodoMVC。每条用例先由 `todo.setup` 打开 All 视图、清空页面存储并重新加载，通过 DOM 确认列表为空，再由 `todo.seed` 添加三个任务；第一条用例校验初始化状态，第二条用 AI 删除和完成任务，再校验最终状态。`todo.captureState` 在每条用例后记录页面状态。运行时需要能访问 TodoMVC 网站。

执行 `pnpm test` 运行测试。Node 列表见 `midscene-node-spec.web.md`；修改配置中的 Node 后执行 `pnpm run nodes` 刷新。用例串行运行，首次失败即停止后续用例（`test.bail: 1`）；失败时仍会保存报告并关闭浏览器。报告位于 `midscene_run/report/`，结构化结果与诊断记录位于 `midscene_run/test-results/<runId>/`。可通过 `MIDSCENE_RUN_DIR` 修改产物根。

当 `MIDSCENE_MODEL_AUTH_MODE=siwc` 时，`pnpm test` 会在启动测试前检查 Midscene 登录凭据。令牌已过期、剩余时间不超过 10 分钟或缺少有效期时，脚本会通过 Midscene 刷新并保存凭据。刷新失败会终止测试，请检查代理或重新登录。可单独执行 `pnpm run pretest` 检查。直接调用 `pnpm exec midscene-test` 会跳过此步骤。

## 发布选定的报告到 GitHub Pages

首次发布前，在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。将工作流和脚本合入 `main`。测试仍在本机运行，GitHub 无需模型密钥或 ChatGPT 登录凭据。

1. 运行 `pnpm test`。测试通过后，`posttest` 自动运行 `pnpm report:prepare`，按文件名中的测试开始时间选择最新报告并覆盖本地的 `pages/index.html`。测试失败时 pnpm 会跳过 `posttest`。如需发布失败报告或其他报告，可手动运行 `pnpm report:prepare "报告文件路径"`。
2. 查看最新报告，确认截图、输入数据、路径和错误信息可以公开。报告会保留在 Git 历史中，脚本不会自动脱敏。
3. 在 `main` 上运行以下命令。它会重新选择最新报告（包括失败的测试），提交 `pages/index.html` 并推送到 `origin/main`。如果工作流尚未纳入当前提交，首次发布会一并提交它。其他暂存文件不会被提交。若有其他未推送的提交，请先单独处理。远程报告相同时跳过推送。

   ```bash
   pnpm report:publish
   ```

4. 在 **Actions → Publish Midscene report** 查看部署。成功后打开 [报告首页](https://yisibell.github.io/agentic-midscene-test/)。每次发布都会替换首页。手动运行工作流会重新发布 `main` 当前提交的报告，不会重新跑测试。

## 准备工作如何执行

| 阶段 | 次数 | 本例中的工作 |
| --- | --- | --- |
| `setup`（项目配置） | 项目一次 | 启动共享 Browser |
| `fileSetup`（项目配置） | 每份文件一次 | 创建独立的 BrowserContext 和 Page，统一设置 1280 × 720 视口 |

首次调用 `getAgent` 时创建 Agent，同一文件内的后续 Node 可复用它。业务 Node `todo.setup` 与配置项 `setup` 无关。

## 注意事项

- 提高 `test.maxConcurrentFiles` 可并发运行文件，文件内用例仍顺序执行。
- 重试不重跑上述三个阶段；`beforeEach` 负责重置业务状态。
- 文件结束后先销毁 Agent、关闭 BrowserContext；所有文件清理完再关闭 Browser。后端账号和数据需自行隔离。
