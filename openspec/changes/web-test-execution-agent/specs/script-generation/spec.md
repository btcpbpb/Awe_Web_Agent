## ADDED Requirements

### Requirement: 生成标准 Playwright 测试脚本

系统 SHALL 基于 Canonical Case 与可用的 Page Object，通过 LLM 与模板生成标准的 Playwright `.spec.ts` 测试文件，每条用例对应一个 `test()`。

#### Scenario: 一条用例生成一个 test
- **WHEN** 系统为一个 Canonical Case 生成脚本
- **THEN** 输出包含一个 `test()`，按用例的 module/title 组织，并可执行于 `@playwright/test`

#### Scenario: 步骤映射为 test.step
- **WHEN** 生成脚本时处理用例步骤
- **THEN** 每个步骤 SHALL 包裹为 `test.step('<人类可读描述>', ...)`，使其在 Allure 中呈现为 step 树

### Requirement: 脚本调用 Page Object

系统 SHALL 使生成的脚本通过 Page Object 方法执行页面操作，而不在 test 中直接编写元素定位逻辑。

#### Scenario: 通过 PO 执行操作
- **WHEN** 用例步骤涉及页面操作（输入、点击、导航）
- **THEN** 生成的脚本 SHALL 调用对应 Page Object 的方法完成操作

### Requirement: 预期结果转换为断言

系统 SHALL 将用例的预期结果转换为可执行断言。

#### Scenario: 文本预期转断言
- **WHEN** 用例预期为可判定的页面状态（如包含某文本、URL 跳转）
- **THEN** 系统生成对应的 `expect` 断言

#### Scenario: 多个预期
- **WHEN** 一个用例的预期结果包含多个判定点
- **THEN** 系统为每个判定点生成独立断言
