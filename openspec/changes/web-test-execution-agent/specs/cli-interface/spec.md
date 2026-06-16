## ADDED Requirements

### Requirement: CLI 驱动端到端流程

系统 SHALL 提供命令行入口，调用 Core Engine 完成从用例输入到报告产出的完整流程。

#### Scenario: 运行 Excel 用例集
- **WHEN** 用户通过 CLI 提供 Excel 文件、登录地址与管理员凭据并执行
- **THEN** 系统依次完成解析、环境准入、脚本生成、执行与报告生成，并在结束时给出汇总

#### Scenario: 运行自然语言用例
- **WHEN** 用户通过 CLI 提供自然语言用例输入
- **THEN** 系统解析为 Canonical Case 并完成后续执行与报告流程

#### Scenario: 准入失败的退出
- **WHEN** 环境准入检测失败
- **THEN** CLI SHALL 以非零退出码结束，并指向「环境不可用」报告

### Requirement: 逻辑沉淀于解耦的 Core Engine

系统 SHALL 将解析、准入、生成、执行、报告等核心逻辑实现于独立于 CLI 的 Core Engine，使后续可被其他外壳（如 MCP、HTTP API）复用。

#### Scenario: CLI 仅为薄外壳
- **WHEN** CLI 处理一次执行请求
- **THEN** 它 SHALL 仅负责参数解析与结果呈现，核心流程由 Core Engine 提供

#### Scenario: 引擎可独立调用
- **WHEN** 未来新增 MCP 或 HTTP 外壳
- **THEN** 该外壳 SHALL 能直接调用同一 Core Engine，而无需复制 CLI 内的业务逻辑

### Requirement: 配置与凭据输入

系统 SHALL 允许通过 CLI 参数或配置文件提供被测 URL、管理员凭据与 LLM provider 配置。

#### Scenario: 提供运行配置
- **WHEN** 用户提供登录地址、管理员账号密码与（可选）LLM provider 配置
- **THEN** 系统在本次执行中使用这些配置，且不在报告中明文输出凭据
