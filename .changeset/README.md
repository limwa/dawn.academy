# Changesets

This directory holds pending [changesets](https://github.com/changesets/changesets). Each one describes a change to one or more workspace packages and the semver bump it needs.

- Run `pnpm changeset` to add one alongside your change.
- On `main`, the release workflow opens a "version packages" PR that applies pending changesets and updates each package's `CHANGELOG.md`.
