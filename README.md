# Web 测试执行 Agent (wtea)

吃进现有测试用例（Excel 8 列模板 / 自然语言），自动完成 **解析 → 环境准入 → Page Object 探查生成 → Playwright 脚本生成 → 隔离执行 → Allure 报告 + 结构化 JSON** 的端到端流程。

基于 **TypeScript + Playwright**，核心逻辑沉淀在解耦的 Core Engine，CLI 仅为薄壳，便于后续接入 MCP / HTTP 外壳。

## 运行前提

- Node.js ≥ 20
- 已安装 Playwright 浏览器：`npx playwright install chromium`
- 被测环境可访问，并提供：
  - **登录地址**（`baseUrl` / `loginUrl`）
  - **管理员账号 + 密码**（其余业务数据在执行时走 UI 自动创建，唯一命名）
- 生成 Allure **HTML** 报告需要 **Allure CLI**（依赖 JRE）。未安装时仍会产出 `allure-results/` 与结构化 JSON，并提示安装命令。
- LLM Provider：默认使用 **Cursor 内置模型**（通过 `cursor-agent` CLI）。也可切换到外部 API（OpenAI / Anthropic / 本地 OpenAI 兼容端点）。

## 安装与构建

```bash
npm install
npx playwright install chromium
npm run build
```

## 配置

可用配置文件（JSON）或 CLI 参数，CLI 参数优先。字符串值支持 `${ENV_VAR}` 环境变量占位。

`wtea.config.json` 示例：

```json
{
  "baseUrl": "https://your-app.example.com",
  "loginUrl": "https://your-app.example.com/login",
  "admin": {
    "username": "${WTEA_ADMIN_USER}",
    "password": "${WTEA_ADMIN_PASS}"
  },
  "llm": {
    "provider": "cursor"
  }
}
```

切换外部大模型（OpenAI 兼容）：

```json
{
  "llm": {
    "provider": "openai",
    "model": "gpt-4o-mini",
    "apiKey": "${OPENAI_API_KEY}",
    "baseUrl": "https://api.openai.com/v1"
  }
}
```

> 选择外部 provider 时若缺少 `apiKey` 等必需项，会清晰报错，不会静默回退。

## 使用

仅解析用例并预览归一后的 Canonical Case（不执行）：

```bash
npm run dev -- parse --excel samples/cases.xlsx
npm run dev -- parse --nl "打开登录页，输入管理员账号密码并登录，预期进入首页"
```

端到端执行（解析 → 准入 → 生成 → 执行 → 报告）：

```bash
# 构建后使用 bin
node dist/cli/index.js run \
  --config wtea.config.json \
  --excel samples/cases.xlsx

# 或开发模式
npm run dev -- run --config wtea.config.json --excel samples/cases.xlsx
npm run dev -- run --config wtea.config.json --nl "..." --headed
```

常用参数：

| 参数 | 说明 |
| --- | --- |
| `--config <path>` | JSON 配置文件 |
| `--excel <path>` | Excel 用例文件（`.xlsx`，固定 8 列模板） |
| `--nl <text>` | 单条自然语言用例 |
| `--base-url` / `--login-url` | 被测根地址 / 登录地址 |
| `--admin-user` / `--admin-pass` | 管理员凭据 |
| `--provider` / `--model` / `--api-key` / `--llm-base-url` | LLM Provider 配置 |
| `--headed` | 有头模式运行浏览器 |
| `--work-dir <dir>` | 产物输出根目录 |

退出码：成功 `0`；执行错误 `1`；**环境准入失败** `2`（并产出「环境不可用」报告）。

## Excel 模板（8 列）

| 用例ID | 模块 | 标题 | 前置条件 | 测试步骤 | 预期结果 | 优先级 | 测试URL |
| --- | --- | --- | --- | --- | --- | --- | --- |

- 测试步骤支持带序号多行（`1.打开… 2.输入…`），自动拆行去序号。
- 前置条件「无」/空 归一为空列表。
- 缺必填字段（用例ID / 测试步骤 / 测试URL）的行标记为不可执行，但不影响其它行。

## 产物

| 路径 | 说明 |
| --- | --- |
| `generated/*.spec.ts` | 每条用例生成的 Playwright 脚本（每用例一个 `test`，步骤为 `test.step`） |
| `page-objects/*.po.ts` | 真实探查 DOM 后生成、沉淀复用的 Page Object（可版本管理） |
| `page-objects/base.ts`、`common.ts` | PO 基类与通用封装（安全点击 / 清空输入 / 等待 / 断言 / `login` / `uniqueName`） |
| `allure-results/` | Allure 原始结果（含 `environment.properties`、`categories.json`） |
| `allure-report/index.html` | Allure HTML 报告（需 Allure CLI） |
| `wtea-result.json` | 结构化 JSON 结果（summary / environment / failures / 报告路径，凭据已脱敏） |

## 架构

```
src/
  cli/            命令行薄壳（commander）
  core/
    engine.ts        Core Engine 接口
    defaultEngine.ts 默认实现
    pipeline.ts      解析→准入→生成→执行→报告 编排
    config.ts        运行配置加载/校验
    redact.ts        凭据脱敏
    types.ts         Canonical Case 等领域模型
    parsing/         Excel / 自然语言 → Canonical Case + 语义化
    readiness/       可扩展准入检查（管理员登录探活为硬门槛）
    pageobject/      DOM 探查 + LLM 生成 PO + 仓库（按页面 key 复用/增量合并）
    scriptgen/       Canonical Case → .spec.ts 模板 + 编译校验
    execution/       Playwright 子进程执行 + 结果解析
    reporting/       Allure HTML + environment.properties + categories + JSON
    browser/         登录探活
  llm/            LlmProvider 抽象（cursor / openai / anthropic / local）
```

## 设计要点

- **Canonical Case** 为唯一中间模型，所有来源归一到它，下游只依赖它。
- **环境准入** 为有序、可扩展的 check 列表；管理员登录探活为必选硬门槛，失败即中止并出「环境不可用」报告。
- **Page Object 先探查再生成**，沉淀为资产并复用 / 增量合并；test 不写裸 locator。
- **执行隔离**：每条用例独立 browser context + 重新登录 + 走 UI 唯一命名造数。
- **报告双轨**：HTML 给人，JSON 给程序/未来 Agent；失败按 环境不可用 / 元素未找到 / 断言失败 / 造数失败 分类。
