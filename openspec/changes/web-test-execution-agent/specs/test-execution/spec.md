## ADDED Requirements

### Requirement: 用例隔离执行

系统 SHALL 为每条用例使用独立的 browser context 执行，使用例之间互不共享会话状态，保证独立性。

#### Scenario: 独立上下文
- **WHEN** 系统执行一条用例
- **THEN** 该用例在全新的 browser context 中运行，不复用其他用例的 cookie/localStorage

#### Scenario: 用例间无依赖
- **WHEN** 用例集合中的任意一条用例失败
- **THEN** 其失败不阻断且不影响其余用例的独立执行结果

### Requirement: 每条用例重新登录

系统 SHALL 在每条用例开始时使用管理员账号重新登录，作为该用例的初始状态。

#### Scenario: 用例起始登录
- **WHEN** 一条用例开始执行
- **THEN** 系统先以管理员账号完成登录，再执行用例步骤

### Requirement: 走 UI 即时造数与唯一命名

系统 SHALL 在用例执行时按需通过 UI 操作创建所需业务数据，且对创建的数据采用唯一命名以避免重复执行时的冲突。

#### Scenario: UI 造数
- **WHEN** 用例需要某业务数据且环境中尚不存在
- **THEN** 系统通过界面操作创建该数据

#### Scenario: 唯一命名避免冲突
- **WHEN** 系统创建测试数据
- **THEN** 数据名称 SHALL 带有唯一标识（如时间戳/UUID），使同一用例可重复执行而不冲突

### Requirement: 采集执行结果与失败证据

系统 SHALL 记录每条用例的执行状态、步骤结果，并在失败时采集证据（截图、trace）。

#### Scenario: 失败时采集证据
- **WHEN** 一条用例的某步骤或断言失败
- **THEN** 系统采集该失败点的截图与 trace，并将其关联到对应用例与步骤

#### Scenario: 记录每步状态
- **WHEN** 用例执行完成
- **THEN** 系统记录每个步骤的通过/失败状态与整体用例结果
