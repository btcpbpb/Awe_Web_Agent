## ADDED Requirements

### Requirement: 生成 Allure HTML 报告

系统 SHALL 通过 `allure-playwright` 在执行过程中产出 `allure-results`，并通过 Allure 生成可视化 HTML 报告。

#### Scenario: 执行后产出报告
- **WHEN** 一次用例集合执行完成
- **THEN** 系统产出 `allure-results` 并生成可在浏览器查看的 Allure HTML 报告

#### Scenario: step 树与证据
- **WHEN** 查看报告中的某条用例
- **THEN** 报告 SHALL 展示该用例的步骤树（含每步通过/失败状态），失败步骤附带截图/trace 附件

### Requirement: 报告承载来源与分组信息

系统 SHALL 在报告中体现用例的模块、优先级与来源信息，支持分组与追溯。

#### Scenario: 按模块/优先级组织
- **WHEN** 报告生成
- **THEN** 用例 SHALL 可按模块分组、按优先级标识严重程度

#### Scenario: 来源可追溯
- **WHEN** 查看某条用例详情
- **THEN** 报告 SHALL 展示其来源（如 Excel 文件名+行号，或自然语言来源）

### Requirement: 失败分类

系统 SHALL 对失败进行分类（如环境不可用、元素未找到、断言失败、造数失败），以区分用例真实失败与执行性问题。

#### Scenario: 分类展示
- **WHEN** 存在失败用例
- **THEN** 报告 SHALL 按失败类别归类展示失败用例

### Requirement: 输出结构化 JSON 结果

系统 SHALL 在生成 HTML 报告的同时输出结构化的 JSON 执行结果，供程序或其他 Agent 消费。

#### Scenario: 机器可读结果
- **WHEN** 一次执行完成
- **THEN** 系统输出包含汇总（总数/通过/失败）、环境状态、失败明细（用例、原因、失败步骤、证据路径、来源）与报告路径的 JSON

#### Scenario: 敏感数据脱敏
- **WHEN** 报告或 JSON 结果包含登录凭据等敏感信息
- **THEN** 系统 SHALL 对敏感数据进行脱敏处理
