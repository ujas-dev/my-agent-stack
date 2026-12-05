---
name: design-tokens
description: Define the visual system (palette, type scale, spacing, radius) reused across the desktop UI and docs; do not vendor third-party UI kits. Prefer existing components; check contrast, focus, labels.
---

# Design-tokens

The desktop UI (`ui/index.html`) is a single self-contained HTML file with inline CSS. Its design tokens are:

- **Color:** `--bg`, `--panel`, `--muted`, `--text`, `--accent`, `--border`, `--card`
- **Type:** system font stack, sizes from 0.72rem to 1.5rem, `tabular-nums` for numbers
- **Layout:** header, tabs, cards, grid, toolbar, `pre` blocks, log tail
- **Radius:** 8–12px; border: 1px solid `--border`

**Rules:**
- Do not vendor Bootstrap, Tailwind, Material, or any third-party design system — keeps the package tiny and dependency-free.
- Reuse existing components; don't invent a new one per page.
- Check contrast (text on `--panel`), focus states (buttons/inputs), and labels (every input has a `<label>`).
- Anti-slop: no generic gradients as a substitute for visual hierarchy.

Tokens live in the `<style>` block of `ui/index.html` and are mirrored in `docs/index.html` so the showcase matches the product.
