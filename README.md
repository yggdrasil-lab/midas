# Midas

Mobile-first progressive web app (PWA) for Yggdrasil Area `10-Wealth`, framing personal wealth, budgeting, and compounding asset yields in terms of Financial Freedom Runway in weeks. Serves as the interactive frontend companion to the Plutus backend (`plutus-api`).

## Services

| Service | Port / Host | Purpose |
| :--- | :--- | :--- |
| `midas-web` | `8080` (`https://midas.${DOMAIN_NAME}`) | Nginx-served React/Vite PWA behind Traefik and Authentik SSO (with priority public PWA asset routes) |

## Prerequisites & Companion Repos

- **Network**: External Docker Swarm overlay `aether-net`
- **Dependencies**: `cerberus` (Authentik forward-auth) and `plutus` (`plutus-api` backend)
- **Shared UI**: `@yggdrasil-lab/ui` (`yggdrasil-lab/ui`)

## Deploy & Test

- **Deploy**: Automated via `.github/workflows/deploy.yml` on merge to `main` (Docker Swarm stack `midas` from `docker-compose.yml`).
- **Test & Build**: `npm ci && npm test && npm run build` (or `run_frontend_tests.py midas` on Gaia host).
- **Visual E2E**: `npx playwright test` (or `forseti-visual-gatekeeper midas` on Gaia host).

## Documentation

Canonical architecture, env vars, runbooks, and visual review docs live in the Second Brain vault:
- `Areas/90-Infrastructure/Midas/Midas Stack.md`
