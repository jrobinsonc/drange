## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`jrobinsonc/drange`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the default five canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Ticket fields

Before you create, triage, start or finish a ticket, read `docs/agents/ticket-fields.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

### Changesets and releases

User-facing PRs update `README.md` and add a `.changeset/*.md` file (`pnpm changeset`); internal, CI and Dependabot PRs omit changesets. See `RELEASING.md` for SemVer rules and the `release:prepare` / `release:tag` runbook.
