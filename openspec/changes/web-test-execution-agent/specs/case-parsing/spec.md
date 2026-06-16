## ADDED Requirements

### Requirement: Excel 用例解析

系统 SHALL 解析符合固定 8 列模板（用例ID、模块、标题、前置条件、测试步骤、预期结果、优先级、测试URL）的 `.xlsx` 文件，并将每一行归一为一个 Canonical Case。

#### Scenario: 标准模板批量导入
- **WHEN** 用户提供包含多行用例且列头匹配模板的 Excel 文件
- **THEN** 系统为每行生成一个 Canonical Case，包含 id、module、title、priority、baseUrl、preconditions、steps、expected 与来源元数据（source=excel、文件名、行号）

#### Scenario: 测试步骤拆分
- **WHEN** 某行的「测试步骤」单元格为带序号的多行文本（如 `1.打开...\n2.输入...`）
- **THEN** 系统按行拆分并去除序号前缀，得到有序的步骤描述列表

#### Scenario: 前置条件归一
- **WHEN** 某行「前置条件」为「无」或空
- **THEN** 系统将该用例的 preconditions 归一为空列表

#### Scenario: 缺列或必填为空
- **WHEN** Excel 缺少模板要求的列，或某行缺少必填字段（如用例ID、测试步骤、测试URL）
- **THEN** 系统报告该行的校验错误并标记为不可执行，但不影响其他合法行的解析

### Requirement: 自然语言用例解析

系统 SHALL 通过 LLM 将自然语言描述的用例解析为 Canonical Case，并保留人类可读的步骤与预期描述。

#### Scenario: 单条自然语言用例
- **WHEN** 用户提供一段自然语言用例描述
- **THEN** 系统输出一个 Canonical Case，包含推断出的 steps、expected 与 baseUrl，并自动生成用例 ID，来源元数据标记 source=natural_language

#### Scenario: 解析结果可供确认
- **WHEN** 自然语言用例完成解析
- **THEN** 系统以结构化形式呈现解析结果（步骤与预期），供调用方在执行前查看

### Requirement: 统一 Canonical Case 模型

系统 SHALL 将所有来源的用例归一为同一个 Canonical Case 模型，使下游生成、执行、报告只依赖该模型。

#### Scenario: 步骤保留语义描述
- **WHEN** 任意来源的用例被归一为 Canonical Case
- **THEN** 每个步骤保留人类可读的描述文本（如「点击登录按钮」），以便后续作为 Allure step 展示

#### Scenario: 来源可追溯
- **WHEN** Canonical Case 被创建
- **THEN** 其元数据 SHALL 记录来源类型与定位信息（Excel 文件名+行号，或自然语言来源），供报告追溯
