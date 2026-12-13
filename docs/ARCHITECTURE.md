# Architecture

```
src/
  app/                 Pages and /api/v1 route handlers
  components/          ui, layout, home, wallet (browser only), market, feature views
  server/              Server-only: db, session, http wrapper, services/{auth,rewards,listings,ai}
  lib/                 Shared pure helpers and validation
db/schema.sql          PostgreSQL schema
contracts/drop_app/    Move package: rewards, quests, achievements, collectibles, game_assets, admin
public/sdk/drop-sdk.js SDK for games and mini apps
public/play/           First-party games
tests/                 Vitest; server tests run real SQL on embedded Postgres
```

## Security model

- Sign-in: single-use nonce, wallet signature, HttpOnly session cookie whose hash is stored.
- Writes require a same-origin request and are rate limited. Admin is checked on the server from `ADMIN_ADDRESSES`.
- Rewards are calculated on the server. Database constraints stop double check-ins and double claims.
- Third-party apps run on their own origin in a sandboxed iframe. The bridge checks window and origin, exposes only profile, address and score, asks the player first, and cannot sign.
- Built-in games are sandboxed to an opaque origin and cannot read cookies.
- Row level security is enabled on every table so Supabase's public API exposes nothing.

## Design choices

- Games and mini apps share `listings` (by `kind`), so review, voting and analytics exist once.
- A submission is a pending `listing_versions` row; the live version stays until approval.
- Check-ins and game sessions stay off chain.
