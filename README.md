# Uilo CI 工作流

各子仓统一复用的 GitHub Actions 工作流；子仓只在 `.github/workflows/ci.yml` 中引用，不复制实现。

## 用法

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
jobs:
  ci:
    uses: UiloOrg/ci-workflows/.github/workflows/package-ci.yml@main
    secrets: inherit
```

## 约定

- 子仓需提供 `ci` 脚本（通常为 `uilo-ci`）。
- 默认从公网 npm 安装 `@uilo/*` 依赖，无需 registry 或规则 token。
- 规则 submodule 默认是公开仓库，checkout 使用当前仓库的 `github.token`；私有规则 submodule 可在仓库配置 `UILO_SUBMODULE_TOKEN`。
- 执行 `ci` 前会按需运行 `uilo-agents-md build` 生成未入库的规则索引。
- 确需私有 registry 时通过 `registry` 输入与 `UILO_REGISTRY_TOKEN` 覆盖；未配置 token 会直接失败。
