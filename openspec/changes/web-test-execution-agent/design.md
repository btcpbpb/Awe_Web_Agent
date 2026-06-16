## Context

QA 团队已有用例（Excel 模板与自然语言），但「用例 → 脚本 → 执行 → 报告」的环节仍靠人工，脚本维护成本高、页面一变即失效。本设计描述一个 TS + Playwright 的测试执行 Agent：归一用例、做环境准入、基于真实 DOM 生成 Page Object、隔离执行、产出 Allure HTML + 结构化 JSON。

约束与既定决策（探索阶段已拍板）：
- 栈：TypeScript + `@playwright/test`。
- 输入：Excel 固定 8 列模板 + 自然语言。
- 测试数据：仅外部提供登录地址 + 管理员账号密码；其余业务数据执行时**走 UI** 即时创建。
- 环境准入：管理员登录探活为硬门槛，check 列表可扩展。
- 用例独立：每条独立 context + 重新登录 + 唯一命名造数。
- Page Object：**真实探查 DOM 生成**，**沉淀为可版本管理资产**。
- 报告：`allure-playwright` → Allure HTML，附结构化 JSON。
- LLM：Provider 抽象，默认 Cursor 内置模型，可切外部 API。
- 入口：**CLI 先行**，核心逻辑在解耦的 Core Engine，预留 MCP/HTTP 外壳。

## Goals / Non-Goals

**Goals:**
- 端到端跑通：给定 Excel/NL 用例 + 登录配置 → 自动生成脚本 → 隔离执行 → 可视化报告。
- Core Engine 与调用外壳解耦，CLI 仅为薄壳。
- Page Object 可复用、可增量更新，脚本不含裸 locator。
- 报告同时服务人（HTML）与程序（JSON）。

**Non-Goals（第一版不做）:**
- 不实现 MCP / HTTP API 外壳（仅做架构预留）。
- 不做用例间依赖或共享登录态复用（坚持独立性）。
- 不做脏数据强清理（采用唯一命名 + 不清理）。
- 不做自然语言用例的批量文件导入（先单条）。
- 不做 Agent「自行推断补全未写明的造数步骤」（造数步骤需用例显式或由可达 UI 流程支持）。
- 不做分布式/并发 worker 池与 Web 控制台。

## Decisions

### D1. 分层架构：Core Engine + 薄外壳
Core Engine 暴露 `parseCases / checkReadiness / generateScripts / runTests / buildReport` 等纯函数式能力；CLI 只做参数解析与结果呈现。
- **为何**：CLI 先行能逼出干净的引擎边界，未来 MCP/HTTP 直接复用，避免逻辑沉积在外壳。
- **备选**：先做 MCP——否决，长耗时任务调试不便，且易把逻辑写进 handler。

### D2. Canonical Case 作为唯一中间模型
Excel 与 NL 解析后都归一为同一 JSON 模型（id/module/title/priority/baseUrl/preconditions/steps[]/expected[]/source）。下游只认它。
- **为何**：两种输入合流到一处，生成/执行/报告无需关心来源。
- **要点**：steps/expected 保留人类可读描述，直接映射 Allure step。

### D3. Excel 解析分层（确定性优先）
列映射（确定）→ 步骤拆行去序号 + 前置/优先级归一（半确定，规则）→ 步骤/预期语义化（LLM）。
- **为何**：尽量用规则消化确定性部分，仅在语义层用 LLM，降低成本与不稳定性。

### D4. Page Object：探查后生成 + 沉淀
首次遇到页面 → 真实打开抓可交互元素 → LLM 生成遵循统一基类/命名规范的 PO → 存入 `page-objects/`；再次遇到复用，必要时增量补充。test 只调用 PO 方法与通用封装（安全点击/输入/等待/截图）。`login(admin)` 与 `create(uniqueName)` 是最高频封装。
- **为何**：探查保证定位准确；沉淀保留 POM 的复用价值（一处改处处生效）。
- **备选**：纯文本猜测 PO（定位不准、命名漂移）、每次临时生成（无积累）——均否决。
- **风险**：PO 仓库的更新/冲突管理需要约定（见 Risks）。

### D5. 执行隔离与造数
每条用例 `browser.newContext()` → 管理员登录 → 走 UI 造数（唯一命名）→ 执行步骤 → 断言 → 采集证据。
- **为何**：context 天然隔离，契合独立性；唯一命名规避重复执行冲突。
- **trade-off**：每条重新登录较慢，但换来强隔离与可复现性，符合既定优先级。

### D6. 报告：Allure + 结构化 JSON 双轨
执行期 `allure-playwright` 产 `allure-results`（step、附件、label、parameter），`allure generate` 出 HTML；同时引擎输出 JSON（summary/environment_ok/failures[]/report path）。环境信息写 `environment.properties`，失败用 `categories.json` 分类。
- **为何**：HTML 给人、JSON 给程序/未来 Agent；分类能区分「用例真失败」与「Agent 没定位到元素」。
- **依赖**：Allure CLI 需 JRE。

### D7. LLM Provider 抽象
统一 `LlmProvider` 接口，调用点（NL 解析、PO 生成、脚本生成）只依赖接口。默认 provider=cursor，可配置 openai/anthropic/local（端点 + 密钥）。
- **为何**：模型可换、调用点不动；默认贴合当前 Cursor 环境。
- **关键落地（待定，见 Open Questions）**：CLI 这类独立进程如何调用「Cursor 内置模型」并非默认通路，候选为 **Cursor CLI（cursor-agent headless）** 或 **Cursor SDK（@cursor/sdk）**；外部 API provider 反而直接。

## Risks / Trade-offs

- **走 UI 造数慢且脆** → 复用 PO 封装、唯一命名、失败采证；将「造数」本身也作为可观测步骤，失败归入 `造数失败` 分类便于定位。
- **探查/造数依赖页面可达** → 与准入门槛一致：环境不可用直接中止，不浪费执行。
- **LLM 生成脚本/PO 质量不稳** → 统一基类与模板约束输出、生成后可编译校验（tsc/lint）、失败分类区分定位问题与真实缺陷。
- **PO 仓库增量更新冲突** → 约定按页面 key 组织文件、生成走「读-合并-写」并保留既有方法；纳入版本管理便于 review。
- **「Cursor 内置模型」接入路径未定** → 设计为 provider 可插拔，先用外部 API 打通端到端，Cursor provider 作为独立适配器后补，不阻塞主流程。
- **脏数据累积** → 第一版唯一命名 + 不清理；若环境对脏数据敏感再引入 teardown。
- **敏感凭据泄露** → 凭据仅运行期使用，报告/JSON 脱敏。

## Migration Plan

全新项目，无存量迁移。落地顺序：脚手架与依赖 → Core Engine 能力骨架 → 解析 → 准入 → PO 探查/生成 → 脚本生成 → 执行 → 报告 → CLI 串联 → 端到端样例验证。回滚即不发布（无线上系统影响）。

## Open Questions

- Cursor 内置模型的具体接入方式（Cursor CLI vs `@cursor/sdk`）——先用外部 API provider 打通，再补 Cursor 适配器。
- 断言能力的第一版边界：先支持「页面包含文本 / URL 跳转」这类最稳的判定，复杂断言后续扩展。
- PO 仓库的页面唯一 key 规则（按 URL 路径 / 页面标题 / 人工标注）。
- 自然语言用例是否需要「执行前人工确认解析结果」的交互环节（CLI 下如何呈现确认）。
