## ADDED Requirements

### Requirement: 基于真实 DOM 探查生成 Page Object

系统 SHALL 在生成某页面的 Page Object 前，真实打开该页面并采集可交互元素信息，再据此生成 Page Object，使元素定位贴合实际页面。

#### Scenario: 探查后生成 PO
- **WHEN** 系统需要为某个尚无 Page Object 的页面生成 PO
- **THEN** 系统打开该页面、采集可交互元素（如输入框、按钮、链接的角色/文案/属性），并据此生成包含稳定 locator 与操作方法的 Page Object

#### Scenario: 页面不可访问
- **WHEN** 目标页面在探查时不可访问
- **THEN** 系统报告 PO 生成失败并说明原因，不生成基于猜测的 Page Object

### Requirement: Page Object 沉淀为可复用资产

系统 SHALL 将生成的 Page Object 持久化到版本可管理的目录中，并在后续遇到相同页面时复用，而非每次重新生成。

#### Scenario: 复用已有 PO
- **WHEN** 系统需要某页面的 Page Object 且该 PO 已存在于仓库
- **THEN** 系统直接复用已有 Page Object，不重复探查生成

#### Scenario: 增量更新
- **WHEN** 已有 Page Object 的页面新增了用例所需但 PO 未覆盖的元素或操作
- **THEN** 系统支持在保留既有内容的前提下对该 Page Object 进行增量补充

### Requirement: 通用操作封装

系统 SHALL 提供通用操作的封装（如安全点击、输入前清空、等待加载完成、统一截图），供 Page Object 与生成的脚本复用。

#### Scenario: 生成脚本调用封装而非裸 locator
- **WHEN** 系统生成 test 脚本
- **THEN** 脚本 SHALL 通过 Page Object 方法与通用封装执行操作，而不直接在 test 中写裸 locator

#### Scenario: 高频业务操作封装
- **WHEN** 用例需要管理员登录或即时造数等高频业务操作
- **THEN** 这些操作 SHALL 以可复用的封装方法（如 `login(admin)`、`create(uniqueName)`）形式提供
