# UiloOrg CI 共享仓 — 子仓规则

> 通用规则：`https://github.com/UiloOrg/agent-rules`（core / testing）。
> 本仓只承载可复用 GitHub Actions 工作流，不存放业务代码。

## 定位

- 各子仓的 CI 实现唯一来源；子仓只保留 `.github/workflows/ci.yml` 引用。
- 父仓通过动态矩阵统一调用子仓的 `ci` 脚本，不在本仓编排。

## 约束

- 不新增与 `uilo-ci` 重复的检查步骤；脚本内逻辑由 `@uilo/cli-config` 的 `uilo-ci` 承载。
- 修改工作流后需在至少一个组件仓与一个非浏览器包上验证。
- 规则 submodule 为公开仓库，checkout 使用 `github.token`；可选内部 registry 使用 `UILO_REGISTRY_TOKEN`，禁止写死凭据。
- 默认 registry 为公网 npm，不要求 `UILO_REGISTRY_TOKEN`。
