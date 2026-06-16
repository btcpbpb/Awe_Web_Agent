## 1. 项目脚手架与依赖

- [x] 1.1 初始化 TS + Node 项目（tsconfig、eslint、目录结构）
- [x] 1.2 安装并配置 `@playwright/test`、`allure-playwright`、`xlsx`
- [x] 1.3 安装浏览器与确认 Allure CLI 可用（`allure generate` 依赖 JRE）
- [x] 1.4 建立目录骨架：`core/`、`page-objects/`、`generated/`、`allure-results/`、`cli/`
- [x] 1.5 编写 README（运行前提：登录地址 + 管理员凭据、配置示例）

## 2. Core Engine 边界与配置

- [x] 2.1 定义 Core Engine 公共接口：`parseCases / checkReadiness / generateScripts / runTests / buildReport`
- [x] 2.2 定义运行配置模型（被测 URL、管理员凭据、LLM provider 配置）与加载/校验
- [x] 2.3 实现凭据脱敏工具（用于报告/JSON 输出）

## 3. LLM Provider 抽象层

- [x] 3.1 定义 `LlmProvider` 接口（供 NL 解析 / PO 生成 / 脚本生成调用）
- [x] 3.2 实现外部 API provider（OpenAI/Anthropic/本地，端点+密钥），用于先打通端到端
- [x] 3.3 实现 Cursor 内置模型 provider 适配器（Cursor CLI 或 @cursor/sdk，二选一落地）
- [x] 3.4 实现 provider 选择逻辑：默认 Cursor，缺配置时清晰报错（不静默回退）

## 4. 用例解析（Canonical Case）

- [x] 4.1 定义 Canonical Case 模型（含 source 元数据，steps/expected 保留可读描述）
- [x] 4.2 实现 Excel 读取与 8 列映射，列头/必填校验
- [x] 4.3 实现测试步骤拆行去序号、前置条件「无」归一、优先级规范化
- [x] 4.4 实现 LLM 步骤/预期语义化（输出动作/断言意图）
- [x] 4.5 实现自然语言用例解析为 Canonical Case（自动生成 ID）
- [x] 4.6 实现解析结果的结构化呈现（供执行前查看/确认）

## 5. 环境准入检测

- [x] 5.1 定义可扩展 Check 接口（返回 pass/fail/skip，必选/可选标记）
- [x] 5.2 实现管理员登录探活 Check（必选硬门槛）
- [x] 5.3 实现准入编排：必选失败即中止并产出「环境不可用」报告
- [x] 5.4 采集环境信息（被测 URL、检测结论、时间）供报告使用

## 6. Page Object 探查与沉淀

- [x] 6.1 实现页面 DOM 探查（采集可交互元素的角色/文案/属性）
- [x] 6.2 定义 PO 基类与通用封装（安全点击、清空输入、等待加载、统一截图）
- [x] 6.3 实现 LLM 基于探查结果生成 PO（遵循基类与命名规范）
- [x] 6.4 实现 PO 仓库：按页面 key 存取、复用、增量合并（读-合并-写）
- [x] 6.5 提供高频业务封装：`login(admin)`、`create(uniqueName)`

## 7. 脚本生成

- [x] 7.1 实现 Canonical Case → `.spec.ts` 模板（每用例一个 test）
- [x] 7.2 步骤包裹为 `test.step('<可读描述>', ...)`
- [x] 7.3 步骤映射为对 Page Object 方法的调用（不写裸 locator）
- [x] 7.4 预期结果转断言（第一版：包含文本 / URL 跳转），支持多断言
- [x] 7.5 生成后做编译/lint 校验，校验失败可反馈/重试

## 8. 用例执行

- [x] 8.1 配置 Playwright（独立 context、reporter=allure-playwright、trace/截图策略）
- [x] 8.2 每用例流程：newContext → 管理员登录 → 走 UI 造数（唯一命名）→ 执行 → 断言
- [x] 8.3 失败时采集截图/trace 并关联到用例与步骤
- [x] 8.4 记录每步状态与用例整体结果，保证用例间互不影响

## 9. 报告

- [x] 9.1 接入 allure-playwright 产出 allure-results（step/附件/label/parameter）
- [x] 9.2 写入 environment.properties（环境与准入信息）
- [x] 9.3 配置 categories.json 失败分类（环境不可用/元素未找到/断言失败/造数失败）
- [x] 9.4 实现 `allure generate` 产出 HTML
- [x] 9.5 输出结构化 JSON 结果（summary/environment_ok/failures[]/report path，含来源，脱敏）

## 10. CLI 串联与端到端验证

- [x] 10.1 实现 CLI：参数/配置解析，调用 Core Engine 全流程
- [x] 10.2 准入失败时以非零退出码结束并指向报告
- [x] 10.3 用一个样例 Excel（数条用例）跑通端到端：解析→准入→生成→执行→HTML+JSON
- [x] 10.4 用一条自然语言用例跑通端到端
- [x] 10.5 校验 Page Object 复用：第二次执行复用已沉淀 PO
