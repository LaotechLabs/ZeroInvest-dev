---
name: vibe-coding-workflow
description: >-
  Use this skill when the user wants to set up or run the 3-stage Vibe Coding
  Workflow (PDP -> UEP -> Project Plan) for a product or repository, scaffold
  Notion-compliant PDP.md, UEP.md, PROJECT_PLAN.md, and PROMPTS.md files, or
  progress a project through the PDP, UEP, and parallel-agent Project Plan gates.
---

# Vibe Coding Workflow

Set up and drive a disciplined, 3-stage Vibe Coding Workflow that takes a raw product vision to parallel multi-agent execution without premature tech choices or context drift:

1. **`PDP.md`** — *What & Why* (Product Description Page)
2. **`UEP.md`** — *How It Is Experienced* (User Experience Plan)
3. **`PROJECT_PLAN.md`** — *How It Is Built in Parallel* (Tech Stack, Contracts & Agent Waves)

All generated Markdown files follow **Notion-compliant formatting** so any document can be pasted or imported directly into Notion without broken layouts.

---

## Step 1: Scaffold the Workflow Files

When setting up the workflow for a project:

1. Confirm the **product name** and **target project directory** (default to the active workspace root if clear; ask if ambiguous).
2. Read the Notion-compliant templates in `./resources/`:
   - [PDP.template.md](./resources/PDP.template.md)
   - [UEP.template.md](./resources/UEP.template.md)
   - [PROJECT_PLAN.template.md](./resources/PROJECT_PLAN.template.md)
   - [PROMPTS.template.md](./resources/PROMPTS.template.md)
3. Create `PDP.md`, `UEP.md`, `PROJECT_PLAN.md`, and `PROMPTS.md` in the target project directory, replacing `{{PRODUCT_NAME}}` with the product name. Do not overwrite existing filled files unless the user asks.

---

## Step 2: Enforce Notion-Compliant Markdown

Whenever creating or editing `PDP.md`, `UEP.md`, `PROJECT_PLAN.md`, or `PROMPTS.md`, enforce these rules:

- **Headings:** Use `H1`–`H3` (`#`, `##`, `###`) only; avoid `####` or deeper.
- **Quotes & Metadata:** Never use multi-line `>` blockquotes with trailing two-space breaks (Notion collapses them). Use a single `>` quote block for **Purpose**, followed by a bullet list for metadata (`Upstream Source`, `Rule`, `Status`).
- **Links:** Reference sibling docs with inline code (`` `PDP.md` ``, `` `UEP.md` ``) rather than relative `./PDP.md` links that break on Notion import.
- **Tables:** Use plain `| --- | --- |` separators (no `:---` alignment colons) and single-line cells.
- **Code Blocks:** Keep fenced code blocks at top-level (never indented inside list items). Use bare ```` ``` ```` for plain text/ASCII diagrams and full language names like ```` ```typescript ````.
- **Lists & Dividers:** Always keep blank lines around `---` dividers. Use consistent 2-space (under `- `) or 4-space (under `1. `) nested indentation.

---

## Step 3: Guide Execution Through Strict Stage Gates

If the user provides a product vision or asks to fill out a stage, execute **one stage at a time** and stop at its gate for approval:

### Stage 1 — Build `PDP.md` (What & Why)
- Stay strictly implementation-agnostic: do **not** propose frameworks, databases, APIs, or UI widget libraries.
- Never invent unstated features, target users, or business rules. Capture everything provided into a `DRAFT` `PDP.md`, normalize terms in the **Domain Concepts & Glossary**, separate V1 MVP from V2+ and explicit **Non-Goals**, and list 5–7 sharp **Open Questions** for any gaps.
- Stop at the **Sign-Off Gate** until the user approves `PDP.md`.

### Stage 2 — Build `UEP.md` (User Experience)
- Treat approved `PDP.md` as the source of truth; do not invent unapproved V1 features or pick implementation frameworks.
- Ask targeted UX clarifying questions if onboarding, permissions, collaboration, latency tolerance, or offline behavior are ambiguous.
- Map out experience tenets, first-60-seconds FTUE, surface map & navigation, step-by-step core journeys, a **State & Edge-Case Matrix** (`Empty`, `Loading`, `Partial/Degraded`, `Error/Recovery`, `Destructive/Undo`), responsiveness/accessibility specs, and a **PDP-to-UEP Traceability Check**.
- Stop at the **Sign-Off Gate** until the user approves `UEP.md`.

### Stage 3 — Build `PROJECT_PLAN.md` (Parallel Agent Execution)
- Read approved `PDP.md` and `UEP.md`.
- **Phase A (Framework Confirmation):** Propose the minimal, best-fit tech stack per layer with tradeoffs tied to `PDP.md`/`UEP.md`, and wait for user confirmation before locking choices.
- **Phase B (Contract-First Decomposition):** Define shared types, schemas, API/event contracts, error formats, and mock strategies (`Wave 0`) **before** assigning non-overlapping parallel modules (`Owned Paths` + standalone DoD per module).
- **Phase C (Editable Execution Sequence):** Present dependency-aware waves (`Wave 0 Foundation/Contracts` → `Wave 1 Parallel Modules` → `Wave 2 Integration/E2E` → `Wave 3 UEP Polish`) so the user can reorder, merge, split, or defer before launching agents.
- Stop at the **Launch Gate**; once approved, generate ready-to-dispatch agent briefs for Wave 0 and Wave 1.

---

## Step 4: Validate Output

After scaffolding or updating the workflow files, verify:
1. All target files (`PDP.md`, `UEP.md`, `PROJECT_PLAN.md`, `PROMPTS.md`) exist with `{{PRODUCT_NAME}}` resolved.
2. Run a quick check on the generated `.md` files to confirm zero Notion violations (no `####`, no `./`, no `:---`, no ```` ```text ````, no ```` ```ts ````, no multi-line `>` with trailing spaces):
   `grep -En '(^####|\./|:---|```text|```ts\b|^> .+  $)' *.md || echo "CLEAN"`
