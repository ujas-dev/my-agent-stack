# ECC Rules — Inventory & Analysis

> Source: https://github.com/affaan-m/ECC/tree/main/rules (copied verbatim).
> 122 files, ~492KB across 22 technology packs + a cross-cutting `common` set.

- `(root)/` — 1 files, 5.6 KB
- `angular/` — 5 files, 19.5 KB
- `arkts/` — 5 files, 22.1 KB
- `common/` — 10 files, 17.0 KB
- `cpp/` — 5 files, 5.2 KB
- `csharp/` — 5 files, 6.9 KB
- `dart/` — 5 files, 22.7 KB
- `fsharp/` — 5 files, 10.6 KB
- `golang/` — 5 files, 2.8 KB
- `java/` — 5 files, 14.9 KB
- `kotlin/` — 5 files, 12.6 KB
- `nuxt/` — 5 files, 10.9 KB
- `perl/` — 5 files, 5.4 KB
- `php/` — 5 files, 5.7 KB
- `python/` — 6 files, 4.7 KB
- `react/` — 5 files, 31.0 KB
- `react-native/` — 8 files, 17.7 KB
- `ruby/` — 5 files, 9.0 KB
- `rust/` — 5 files, 16.5 KB
- `swift/` — 5 files, 5.3 KB
- `typescript/` — 5 files, 6.6 KB
- `vue/` — 5 files, 10.4 KB
- `web/` — 7 files, 15.7 KB

## Cross-cutting `common` pack

### `common/agents.md` (2602 B)
Headings: Agent Orchestration | Available Agents | Immediate Agent Usage | Parallel Task Execution | GOOD: Parallel execution | BAD: Sequential when unnecessary

### `common/code-review.md` (3502 B)
Headings: Code Review Standards | Purpose | When to Review | Review Checklist | Security Review Triggers | Review Severity Levels

### `common/coding-style.md` (2537 B)
Headings: Coding Style | Immutability (CRITICAL) | Core Principles | File Organization | Error Handling | Input Validation

### `common/development-workflow.md` (2252 B)
Headings: Development Workflow | Feature Implementation Workflow

### `common/git-workflow.md` (837 B)
Headings: Git Workflow | Commit Message Format | Pull Request Workflow

### `common/hooks.md` (768 B)
Headings: Hooks System | Hook Types | Auto-Accept Permissions | TodoWrite Best Practices

### `common/patterns.md` (1022 B)
Headings: Common Patterns | Skeleton Projects | Design Patterns

### `common/performance.md` (1647 B)
Headings: Performance Optimization | Model Selection Strategy | Context Window Management | Extended Thinking + Plan Mode | Build Troubleshooting

### `common/security.md` (862 B)
Headings: Security Guidelines | Mandatory Security Checks | Secret Management | Security Response Protocol

### `common/testing.md` (1400 B)
Headings: Testing Requirements | Minimum Test Coverage: 80% | Test-Driven Development | Troubleshooting Test Failures | Agent Support | Test Structure (AAA Pattern)


## Root files

### `README.md` (5694 B)
Headings: Rules | Structure | Installation | Install common + one or more language-specific rule sets | Install multiple languages at once | Create the ECC rule namespace once. | Install common rules (required for all projects) | Install language-specific rules based on your project's tech stack


## Technology packs (on-demand — wire only when working in that stack)

- `angular/`: 5 files — e.g. `coding-style.md` :: Angular Coding Style | Version Awareness | File Naming
- `arkts/`: 5 files — e.g. `coding-style.md` :: HarmonyOS / ArkTS Coding Style | ArkTS Language Constraints | Naming Conventions
- `cpp/`: 5 files — e.g. `coding-style.md` :: C++ Coding Style | Modern C++ (C++17/20/23) | Resource Management
- `csharp/`: 5 files — e.g. `coding-style.md` :: C# Coding Style | Standards | Types and Models
- `dart/`: 5 files — e.g. `coding-style.md` :: Dart/Flutter Coding Style | Formatting | Immutability
- `fsharp/`: 5 files — e.g. `coding-style.md` :: F# Coding Style | Standards | Types and Models
- `golang/`: 5 files — e.g. `coding-style.md` :: Go Coding Style | Formatting | Design Principles
- `java/`: 5 files — e.g. `coding-style.md` :: Java Coding Style | Formatting | Immutability
- `kotlin/`: 5 files — e.g. `coding-style.md` :: Kotlin Coding Style | Formatting | Immutability
- `nuxt/`: 5 files — e.g. `coding-style.md` :: Nuxt Coding Style | Directory layout | Auto-imports discipline
- `perl/`: 5 files — e.g. `coding-style.md` :: Perl Coding Style | Standards | Immutability
- `php/`: 5 files — e.g. `coding-style.md` :: PHP Coding Style | Standards | Immutability
- `python/`: 6 files — e.g. `coding-style.md` :: Python Coding Style | Standards | Immutability
- `react/`: 5 files — e.g. `coding-style.md` :: React Coding Style | File Extensions | Naming
- `react-native/`: 8 files — e.g. `accessibility.md` :: React Native / Expo Accessibility | Labeling | State & Live Regions
- `ruby/`: 5 files — e.g. `coding-style.md` :: Ruby Coding Style | Standards | Formatting And Linting
- `rust/`: 5 files — e.g. `coding-style.md` :: Rust Coding Style | Formatting | Immutability
- `swift/`: 5 files — e.g. `coding-style.md` :: Swift Coding Style | Formatting | Immutability
- `typescript/`: 5 files — e.g. `coding-style.md` :: TypeScript/JavaScript Coding Style | Types and Interfaces | Immutability
- `vue/`: 5 files — e.g. `coding-style.md` :: Vue Coding Style | SFC Structure | Reactivity Discipline
- `web/`: 7 files — e.g. `coding-style.md` :: Web Coding Style | File Organization | CSS Custom Properties

## Wiring recommendation

- ALWAYS-ON: `common/**` (cross-cutting conduct) via the `instructions` field in configs/kilo.json and opencode.jsonc.
- ON-DEMAND: language packs — add one glob line per active stack (e.g. `rules/upstream/ecc/python/**/*.md`) when a project uses it; remove afterwards.
- Antigravity: keep Global Rules paste lean (discipline only); the packs remain reference material here.
