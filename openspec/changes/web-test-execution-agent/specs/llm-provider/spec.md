## ADDED Requirements

### Requirement: LLM Provider 抽象层

系统 SHALL 通过统一的 Provider 抽象访问大模型，使 NL 解析、Page Object 生成、脚本生成等调用点与具体模型实现解耦。

#### Scenario: 调用点不感知具体 provider
- **WHEN** 任一功能模块需要调用 LLM
- **THEN** 它通过统一的 Provider 接口调用，不直接依赖某个具体模型供应商的 SDK

### Requirement: 默认使用 Cursor 内置模型

系统 SHALL 在未显式配置时，默认使用 Cursor 内置模型作为 LLM Provider。

#### Scenario: 默认 provider
- **WHEN** 用户未配置任何 LLM provider
- **THEN** 系统使用 Cursor 内置模型完成 LLM 调用

### Requirement: 可配置外部大模型 API

系统 SHALL 支持通过配置切换到外部大模型 API（如 OpenAI、Anthropic、本地模型），包括所需的端点与密钥。

#### Scenario: 切换到外部 API
- **WHEN** 用户配置了外部大模型的类型、端点与密钥
- **THEN** 系统使用该外部模型完成 LLM 调用，而调用点代码无需改动

#### Scenario: 配置缺失或无效
- **WHEN** 选择了外部 provider 但缺少必需的密钥或端点
- **THEN** 系统报告清晰的配置错误，而不是静默回退
