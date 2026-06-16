## Why

QA 团队当前需要手工把测试用例翻译成自动化脚本、维护元素定位、逐条执行并整理报告，成本高且页面一变就失效。我们希望有一个 Web 测试执行 Agent：吃进现有的用例（Excel 模板 + 自然语言），自动生成可维护的 Playwright 脚本、隔离执行、并产出可视化报告，让「写用例」之后的环节尽量自动化。

## What Changes

- 新增一个基于 **TypeScript + Playwright** 的测试执行 Agent，端到端串起「用例 → 脚本 → 执行 → 报告」。
- 支持两类用例输入：**Excel（固定 8 列模板）** 与 **自然语言**，统一归一为内部的 Canonical Case 模型。
- 执行前进行**环境准入检测**：用管理员账号登录探活作为硬门槛，不可用则中止并出「环境不可用」报告；准入设计为可扩展的 check 列表。
- 脚本生成采用 **Page Object 设计**：先**真实探查目标页面 DOM** 再生成 Page Object，PO **沉淀为可版本管理的资产**，test 文件只调用 PO 方法。
- 用例执行保证**独立性**：每条用例使用独立 browser context、重新用管理员登录、按需**走 UI 即时造数**（唯一命名避免冲突），用例间无依赖。
- 测试数据策略：仅外部提供「登录地址 + 管理员账号密码」，其余业务数据在用例执行时自动创建。
- 报告使用 **Allure**（`allure-playwright` → `allure generate`）产出可视化 **HTML**，并同时输出**结构化 JSON** 结果供程序/未来 Agent 消费。
- LLM 接入抽象为 **Provider 层**：默认走 **Cursor 内置模型**，并支持通过 **API 接入其他大模型**（OpenAI/Anthropic/本地等）。
- 对外暴露能力：**第一版以 CLI 为入口**，所有逻辑沉淀在解耦的 **Core Engine**，为后续 MCP / HTTP API 等外壳预留。

## Capabilities

### New Capabilities
- `case-parsing`: 把 Excel(8列) 与自然语言用例解析、归一为 Canonical Case 模型（含来源元数据、步骤/预期的语义化描述）。
- `environment-readiness`: 执行前的环境准入检测，管理员登录探活为必选硬门槛，check 列表可扩展。
- `page-object-generation`: 真实探查页面 DOM 生成 Page Object，并沉淀为可复用、可增量更新的资产。
- `script-generation`: 基于 Canonical Case 与 Page Object，用 LLM + 模板生成标准 Playwright `.spec.ts`（`test.step` 保留人类可读步骤描述）。
- `test-execution`: 用例隔离执行（独立 context + 重新登录 + 走 UI 即时造数 + 唯一命名），采集状态与失败证据。
- `reporting`: 通过 allure-playwright 产出 Allure HTML 报告，并输出结构化 JSON 结果与环境信息/失败分类。
- `llm-provider`: LLM 接入抽象层，默认 Cursor 内置模型，可配置切换到外部 API 大模型。
- `cli-interface`: 命令行入口，调用 Core Engine 完成解析/准入/生成/执行/报告全流程。

### Modified Capabilities
<!-- 无现有 spec，全部为新增能力 -->

## Impact

- **新代码库**：从零搭建 TS + Playwright 项目（`@playwright/test`、`allure-playwright`、`xlsx` 读表、LLM SDK）。
- **目录资产**：新增 `page-objects/`（沉淀的 PO 仓库）、`allure-results/`、`allure-report/`、生成的 `*.spec.ts`、Canonical Case 的 JSON 中间产物。
- **外部依赖**：Allure CLI（需 JRE）用于 `allure generate`；Cursor 模型接入方式（Cursor CLI/SDK）需在 design 中确定具体落地路径。
- **运行前提**：被测环境可访问、提供登录地址与管理员账号；造数走 UI 要求相关创建流程在界面可达。
- **配置**：管理员凭据、被测 URL、LLM provider 与 API key 等需安全管理（报告中对敏感数据脱敏）。
