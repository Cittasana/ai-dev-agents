# AI Dev Agents Learning System

Persistent knowledge storage for autonomous team learning.

## Structure

- **patterns.jsonl** - Reusable code patterns and architecture decisions
- **errors.jsonl** - Bug patterns, error messages, and solutions
- **context.jsonl** - Project architecture, conventions, team rules
- **communication.jsonl** - Effective collaboration and coordination patterns

## Format

Each line is a JSON object (JSONL format):
- Append-friendly (no need to rewrite entire file)
- One entry per line
- See schema.json for entry structure

## Usage

**Session Start:** Load .learning/ files into MCP Memory (ephemeral)
**Session Work:** Teammates interact with MCP Memory (real-time)
**Validation:** Consensus validation via Plan 05-03 tools
**Session End:** Validated patterns saved to .learning/ and committed to Git

## Validation

Entries require N teammate validations (default: 2) before persisting to Git.
See Plan 05-03 for consensus validation workflow.
