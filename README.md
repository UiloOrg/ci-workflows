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
- `UILO_RULES_TOKEN` 用于递归 checkout 私有规则 submodule。
- `UILO_REGISTRY_TOKEN` 可选，用于内部 registry 认证。
