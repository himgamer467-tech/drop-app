# Drop App

**Everything Web3. One Drop.** A mobile-first Web3 super app on Sui Testnet.

## Status

| Area | State |
| --- | --- |
| Wallet connect, balances, send, receive QR, history | Built. **Not yet tested against live Testnet** |
| Swap (DeepBook V3 Testnet) | Built. **Not yet tested against live Testnet** |
| Google sign-in (Enoki zkLogin) | Built. Needs keys, untested |
| Daily GM, STAR Points, missions, referrals, leaderboard | Working, tested locally |
| Mini apps, games, developer portal, review, SDK | Working, tested locally. One built-in game: Drop Catch |
| Admin panel, audit log | Working, tested locally |
| AI assistant | Built. Needs a provider key, untested against a real provider |
| NFT inventory, transfer, souvenir mint | Built, untested against live Testnet. Mint needs `NEXT_PUBLIC_PACKAGE_ID` |
| Move contracts | 6 unit tests pass. **Not published** |
| Earn, Card | Not built: no verified provider |

## Run locally

Needs Node 20.19+. No environment variables required; an embedded Postgres is created in `.data/`.

```bash
npm install
npm run dev
npm test
npm run typecheck
```

`npm run build && DROP_LOCAL_DB=1 npm start` runs a production build with the embedded database.
Sign-in verifies signatures through Sui Testnet, so it needs network access.

## Deploy from a phone

1. **GitHub:** create an empty repository. In Codespaces upload the zip, unzip it, commit and push.
2. **Supabase:** create a project, open the SQL editor, paste all of `db/schema.sql`, run it.
   Copy the *connection pooler* connection string.
3. **Vercel:** import the repository and add `DATABASE_URL`. Deploy.
4. Open the site, connect your wallet and sign in. Put your address in `ADMIN_ADDRESSES`, redeploy, open `/admin`.

## Environment variables

| Name | Unlocks | Secret |
| --- | --- | --- |
| `DATABASE_URL` | Accounts, rewards, marketplace, admin | Yes |
| `ADMIN_ADDRESSES` | `/admin` for these wallets | No, server only |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google sign-in | No |
| `NEXT_PUBLIC_ENOKI_API_KEY` | Google sign-in (public key only) | No |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | AI assistant | Key is secret |

For Google sign-in, add `https://YOUR-DOMAIN/wallet` as an authorised redirect URI in Google Cloud, and register the client ID and domain in the Enoki portal with Testnet enabled.

## Contracts

```bash
sui move test --path contracts/drop_app --build-env testnet
```

After publishing, call `collectibles::setup_display` once with the Publisher object and the display registry (`0xd`). The app does not call these contracts yet.

## Known limits

- Anti-bot protection is basic: one account per wallet, rate limits, admin bans. New wallets are free, so do not give rewards monetary value on this design.
- "Games played" and review missions count actions reported by the player's browser. Keep those rewards small.
- Game scores are reported by the game and never pay rewards.
- Icons and screenshots are HTTPS links; file upload and IPFS storage are not built.
- Games and mini apps are hosted by their developers. Review checks a URL, and the developer can change its content later.
- Sponsored transactions and NFT marketplace trading are not built.
- No external security audit has been done. Testnet only.

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RESOURCES.md](docs/RESOURCES.md).

## Google, email and X login

Set `NEXT_PUBLIC_PRIVY_APP_ID` (public App ID, not the secret). In the Privy dashboard enable Google, Email and Twitter, and add your site under allowed origins. Users get an embedded Sui wallet; the app asks for approval before every signature. Not yet tested against a live Privy app.
