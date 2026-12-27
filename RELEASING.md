# Releasing

DRange follows [Semantic Versioning](https://semver.org). Releases are managed
with [Changesets](https://changesets.dev). Packagist reads the version from git
tags (`vMAJOR.MINOR.PATCH`), so do not add a `version` field to
`composer.json`. The `version` in `package.json` only drives the release tooling.

## Requirements

- Node.js 22.18 or later and [pnpm](https://pnpm.io) (`pnpm install`)
- PHP and Composer (`composer install`)
- [GitHub CLI](https://cli.github.com), signed in (`gh auth login`)
- [Commit signing](https://docs.github.com/authentication/managing-commit-signature-verification)
  set up in git, for signed tags

## Pull requests and changesets

A pull request with a user-facing change updates `README.md` and includes a
changeset, created with `pnpm changeset`. Internal, CI and Dependabot pull
requests leave it out. Choose the bump:

- **major**: a backwards-incompatible change to the public API.
- **minor**: new functionality, or tightening that only rejects input that was
  already invalid.
- **patch**: backwards-compatible bug fixes only.

## Cutting a release

1. From a clean, up-to-date `master`, prepare the Release PR:

   ```bash
   pnpm run release:prepare
   ```

   This updates `package.json` and `CHANGELOG.md` from the pending changesets,
   runs the tests, pushes `release/vX.Y.Z` and opens a pull request.

2. Once CI passes, merge the Release PR. Then tag it:

   ```bash
   git checkout master && git pull --ff-only
   pnpm run release:tag
   ```

   After you confirm, this creates and pushes the signed tag `vX.Y.Z`. The
   `Release` workflow checks the tag, runs the tests and creates the GitHub
   release from that version's `CHANGELOG.md` section.

Packagist publishes a version as soon as its tag is pushed, even if the
`Release` workflow then fails. A released tag is never moved or reused: fix a bad
release by releasing a new version.
