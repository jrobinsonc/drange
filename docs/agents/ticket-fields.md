# Ticket fields

Every ticket needs three native GitHub fields before it enters `ready-for-agent` or `ready-for-human`: **Type**, **Priority** and **Relationships**. This applies however the ticket gets there: `/triage`, a quick override ("move #42 to ready-for-agent"), or `/to-tickets`.

| Ticket moves to                        | Type     | Priority | Relationships         |
| -------------------------------------- | -------- | -------- | --------------------- |
| `ready-for-agent` or `ready-for-human` | Required | Required | Check required        |
| `needs-info`                           | If clear | If clear | If clear              |
| `wontfix`                              | If clear | Skip     | Only link a duplicate |

A ticket the maintainer asks for in plain words starts in `needs-triage` and doesn't need the fields yet. Tickets from `/to-tickets` go straight to `ready-for-agent`, with the fields set.

## Type

Type replaces the `bug` and `enhancement` category labels. When a skill asks for a category role, set the Type instead and never add those labels. When you set the Type of an open ticket that still has one of them, remove the label.

| Type      | Meaning                                                          |
| --------- | ---------------------------------------------------------------- |
| `Bug`     | Something that should work is broken                             |
| `Feature` | A user of the project gets something new or improved             |
| `Task`    | Everything else: chores, refactoring, CI, documentation, content |

When a skill treats bugs and enhancements differently (e.g. how to close a `wontfix`), read `Bug` as a bug and `Feature` or `Task` as an enhancement.

## Priority

| Priority | Meaning                                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Urgent` | Causing harm now: a security hole, an outage, data loss. Do it before anything else                                                                                  |
| `High`   | Needs to be done as soon as possible, but isn't causing harm. It blocks another ticket above `Low`, or it helps achieve what the maintainer is focusing on right now |
| `Medium` | Needs to be done, but can wait its turn. The default                                                                                                                 |
| `Low`    | Nice to have, and fine if it never happens                                                                                                                           |

The maintainer usually decides what is `High`. Propose `Medium` by default, and never set `High` without the maintainer's approval. If a ticket looks like `High`, say why and let them choose.

## Relationships

Always check, but only link what is real. Search the open tickets for a parent, tickets that block this one, tickets it blocks, and duplicates. If there are none, report "Relationships: none found" instead of forcing a link.

"Blocked by" means the work **can't start** until the other ticket closes, not just that the two are related.

## Who decides

Propose all three values, each with a short reason, in the same message that recommends the state, and apply them once the maintainer approves. For a quick override, include them in the confirmation. For `/to-tickets`, show them in the proposed breakdown.

If a ticket already has a value, keep it. If you disagree with it, say so and change it only if the maintainer agrees.

When you change a field, correct any sentence in the ticket that contradicts it, such as "nothing is waiting for this" on a ticket that now blocks another.

## Commands

- **Read all three**: `gh issue view <n> --json issueType,parent,subIssues,blockedBy,blocking` for Type and relationships, and `gh api repos/<owner>/<repo>/issues/<n>/issue-field-values --jq '.[] | select(.issue_field_name == "Priority") | .single_select_option.name'` for Priority (no output means it isn't set).
- **Set the Type**: `gh issue edit <n> --type <Bug|Feature|Task>`.
- **Set the relationships**: `gh issue edit <n> --parent <parent>`, `--add-blocked-by <n>,<n>`, `--add-blocking <n>,<n>`. Each has a `--remove-*` counterpart.
- **Close as a duplicate**: post the explanation with `gh issue comment`, then `gh issue close <n> --duplicate-of <original>`.
- **Set the Priority**: `gh issue edit` has no option for it, so use the API. Look up the field and option ids first:

  ```sh
  gh api graphql -F owner='{owner}' -F repo='{repo}' -f query='
    query($owner: String!, $repo: String!) {
      repository(owner: $owner, name: $repo) {
        issueFields(first: 20) {
          nodes { ... on IssueFieldSingleSelect { id name options { id name } } }
        }
      }
    }' --jq '.data.repository.issueFields.nodes[] | select(.name == "Priority")'
  ```

  Then set the value:

  ```sh
  gh api graphql \
    -f issue="$(gh issue view <n> --json id --jq .id)" \
    -f field='<field-id>' -f option='<option-id>' -f query='
    mutation($issue: ID!, $field: ID!, $option: ID!) {
      setIssueFieldValue(input: {
        issueId: $issue
        issueFields: [{ fieldId: $field, singleSelectOptionId: $option }]
      }) { issue { number } }
    }'
  ```

## Size labels

Apply exactly one when a ticket moves to `ready-for-agent` or `ready-for-human`. Replace it, don't stack it, if the estimate changes.

| Label     | Meaning                                                          |
| --------- | ---------------------------------------------------------------- |
| `size:XS` | Trivial: typo, copy, one-line config (< 1h)                      |
| `size:S`  | Small: one file/component, no new concepts (≤ half day)          |
| `size:M`  | Medium: a few files, maybe a new component or API route (~1 day) |
| `size:L`  | Large: cross-cutting change, new feature slice (2–3 days)        |
| `size:XL` | Too big: split with `/to-tickets` before work starts             |

A `size:XL` ticket is not ready to be worked on: break it into smaller tickets first, then size each of those.

## Progress labels

1. Before starting work on a ticket, add `in-progress`.
2. When the work is complete, remove `in-progress` and the triage labels, and add `needs-qa`.
3. In the final commit, close the ticket from the footer (e.g. `closes #170`), separated by a blank line.
