# agentic-midscene-test

A Midscene Test project for Web, based on the TodoMVC Test Runner example. For direct Playwright integration, see the separate [Playwright example](https://github.com/web-infra-dev/midscene-example/tree/main/playwright-demo).

If you skipped installation during creation, run `pnpm install --ignore-workspace`. The `postinstall` script automatically generates `midscene-node-spec.web.md` after each dependency installation. If lifecycle scripts are disabled, run `pnpm run nodes` manually.

Copy `.env.example` to `.env`, then choose and configure a model using the [supported models and setup guide](https://www.midscenejs.com/model-api-setup.html). Do not commit `.env` to your repository; inject the model configuration as environment variables in CI.

After configuring `.env`, run `pnpm exec midscene-test model verify` from the project directory to check model connectivity and Midscene compatibility. This check does not require a browser or device. If it fails, see [Model debugging and observability](https://www.midscenejs.com/model-debugging-observability.html) before running tests.

Install Chromium before the first test: `pnpm exec playwright install chromium`.

`cases/todo.yaml` visits the public React TodoMVC page. `beforeEach` runs `todo.setup` to open All view, clear page storage, reload, and verify an empty list through the DOM, then creates three Todos through `todo.seed`. The first case checks the seed with `todo.expectState`; the second deletes and completes Todos with AI, then checks the exact remaining state. `afterEach` records the page state through `todo.captureState`. The site must be reachable when tests run.

Run tests with `pnpm test`. Read `midscene-node-spec.web.md` for the available Nodes and their inputs.

After changing Node registrations in `midscene.config.ts`, run `pnpm run nodes` to refresh the spec. This loads the configuration without connecting to a device or running tests. Extension factories must only acquire runtime resources inside Node execution.

Tests run serially and stop after the first failed case (`test.bail: 1`). Reports are saved and the browser is closed on failure. Reports are written to `midscene_run/report/`; structured results and diagnostic records are saved in `midscene_run/test-results/<runId>/`. Set `MIDSCENE_RUN_DIR` to change the artifact root.

## Publish a local report to GitHub Pages

Select **Settings → Pages → Build and deployment → Source → GitHub Actions**. After a successful `pnpm test`, the `posttest` hook runs `pnpm report:prepare` automatically to copy the latest report to `pages/index.html`. Failed runs skip this hook. To select a failed or older report, run `pnpm report:prepare "<path-to-report.html>"`.

Review the latest report for sensitive screenshots, inputs, and logs before running `pnpm report:publish` on `main`. It prepares the latest report again (including failed runs), commits `pages/index.html` and pushes to `origin/main`. The first publish also includes the Pages workflow if missing from HEAD. The report remains in Git history. Manual workflow runs redeploy the committed report. See the [publishing instructions in Chinese](README.zh.md#发布选定的报告到-github-pages).

## How preparation works

| Stage | Frequency | What this example does |
| --- | --- | --- |
| `setup` (project configuration) | Once per project | Starts a shared Browser |
| `fileSetup` (project configuration) | Once per file | Creates a separate BrowserContext with a 1280 × 720 viewport and a Page for the Nodes |

The first call to `getAgent` creates the Agent for reuse within the file. The business Node `todo.setup` is unrelated to the `setup` configuration field.

## Usage notes

- Raise `test.maxConcurrentFiles` to run files concurrently. Cases within a file stay sequential.
- Retries do not repeat these three stages; `beforeEach` resets business state.
- File cleanup destroys the Agent and closes the BrowserContext. The Browser closes after all file cleanup. Isolate backend accounts and data separately.
