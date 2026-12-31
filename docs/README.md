# CVA Muebles Documentation

This documentation follows the [Diátaxis](https://diataxis.fr/) framework, separating explanation, step-by-step guides, technical reference, and architecture decisions.

## Structure

| Section | Purpose | Documents |
|---|---|---|
| **Explanation** | How the system works and why | [System Architecture & Diagrams](./architecture.md) |
| **Architecture Decisions** | Immutable record of key technical choices | [ADR Index](./adr/README.md) |
| **How-to Guides** | Task-oriented operational procedures | [Creating 3D Furniture Models](./guides/creating-3d-furniture.md) ([Claude skill](../.claude/skills/furniture-3d-model/SKILL.md)) · [Deployment & Backups](./guides/deployment.md) |
| **Reference** | Factual lookup tables | [Environment Variables](./reference/environment-variables.md) |

## Code-level Documentation

Source code across `packages/shared`, `apps/api`, `apps/web`, and `tools/muebles-3d` uses **TSDoc** (`/** ... */`) on exported classes, interfaces, ports, services, hooks, and public functions. Hover over any symbol in VS Code to inspect its contract, parameters, return values, and thrown errors.
