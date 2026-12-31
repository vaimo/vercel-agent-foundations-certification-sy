# Ship It Shop — Vercel Agent Foundations Certification

A Next.js e-commerce app used as the hands-on project for the [Vercel Agent Foundations Certification](https://ship-sf-agent-foundations-docs.vercel.app/docs). The storefront brand is **Ship It Shop**; the backend it talks to is the Vercel Swag Store API.

The repo has two layers:

1. **A working storefront** — products, search, product pages, cart, promotions, and categories, backed by the live Vercel Swag Store API. There is no local product or cart database; reads happen in Server Components and mutations go through Server Actions, so the deployment-protection secret never reaches the client.
2. **Two AI agents**, both built with the AI SDK and AI Elements, running as durable Vercel Workflows through Vercel AI Gateway:
   - **Shopping agent** (robot icon in the header): searches products, shows them as cards, gives details and files full-order returns. The conversation survives a page refresh.
   - **Store admin agent** (`/admin`): answers questions about tickets, returns, inventory and sales, computes results in Vercel Sandbox and remembers store preferences.

## Tech stack

- **Next.js 16** (App Router) with **React 19**
- **TypeScript** (`strict`), `@/*` path alias → project root
- **Tailwind CSS v4** + **shadcn/ui** (new-york style); `lucide-react` icons
- **AI SDK 7** (`ai`, `@ai-sdk/react`, `@ai-sdk/workflow`), **Vercel Workflows** (`workflow`), and **Vercel Sandbox** (`@vercel/sandbox`)
- **pnpm >= 11** (see `package.json` and `pnpm-lock.yaml`)

## Getting started

Prerequisites: Node.js 22+ (Node.js 24+ if continuing to the Eve chapters) and [pnpm](https://pnpm.io) >= 11.

```bash
pnpm install
cp .env.example .env.local   # then fill in BYPASS_SECRET
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The storefront only needs `BYPASS_SECRET`. The agents also need model and Sandbox access: run `vercel link` and `vercel env pull .env.local`. The pulled `VERCEL_OIDC_TOKEN` expires after 12 hours, so pull it again when it does.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `BYPASS_SECRET` | Yes | Vercel deployment-protection bypass secret. Sent as the `x-vercel-protection-bypass` header (and query param) on every Swag Store API call. Server-only — never give it a `NEXT_PUBLIC_` prefix. |
| `API_BASE_URL` | No | Override the backend API base URL. Defaults to `https://vercel-agentic-swag-store-api.vercel.app/api`. |
| `VERCEL_OIDC_TOKEN` | For the agents (local) | Written by `vercel env pull`. Gives access to AI Gateway and Vercel Sandbox. Set automatically on Vercel. |
| `AI_GATEWAY_API_KEY` | No | Alternative to OIDC for AI Gateway only. The admin Sandbox still needs the OIDC token. |
| `NEXT_PUBLIC_SITE_URL` | No | Public site URL used for metadata. Defaults to `http://localhost:3000`. |

`.env.local` is gitignored; `.env.example` is the redacted template.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the dev server on http://localhost:3000 |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |

There is no test framework configured.

## Project structure

```
app/
  (store)/                 # storefront route group
    page.tsx               # / — home (force-static, revalidate 60)
    search/                # /search — dynamic, reads ?q & ?category
    products/[param]/      # /products/:idOrSlug — SSG product detail
  admin/                   # /admin dashboard + /admin/login (demo auth)
  api/chat/                # shopping chat and stream reconnection
  admin/api/chat/          # admin chat and stream (sign-in required)
  layout.tsx               # synchronous root layout (keeps routes statically renderable)
lib/
  api.ts                   # typed fetch wrapper for the Swag Store API (server-only)
  types.ts                 # shared API/domain types
  format.ts                # formatPrice() — API prices are integer cents
  cart-token.ts            # httpOnly cart_token cookie helpers
  cart-actions.ts          # 'use server' cart mutations (revalidateTag('cart'))
  admin-auth.ts            # demo admin auth constants
  admin-actions.ts         # 'use server' admin login/logout
  agent.ts, tools.ts       # shopping agent and its tools
  admin-tools.ts           # admin back-office, bash and memory tools
  sandbox.ts               # admin Sandbox: analysis files and saved memory
  workflows/               # durable shopping, admin and return workflows
components/
  cart-*.tsx               # cart provider, button, and sheet (client)
  agent-chat.tsx, admin-agent-chat.tsx, ai-elements/   # chat UIs
  header, footer, product-*, promo-banner, category-showcase, ...
```

## How it works

### Storefront & data layer

`lib/api.ts` is a typed `fetch` wrapper that talks to the live Swag Store API and injects the `BYPASS_SECRET`. It's server-only by convention. Read endpoints use ISR (`next: { revalidate: 300, tags: [...] }`); stock checks and all cart endpoints use `cache: 'no-store'`. Cart mutations run as Server Actions and call `revalidateTag('cart')`.

The cart UUID issued by the API is stored in an `httpOnly` `cart_token` cookie (`lib/cart-token.ts`). `components/cart-provider.tsx` hydrates the cart on the client at mount and uses `useOptimistic` for snappy updates, so the root layout can stay synchronous and routes can render statically.

Render modes: `/` is **static** (`revalidate = 60`), `/products/[param]` is **SSG** (`generateStaticParams` + `generateMetadata`), and `/search` is **dynamic** (it reads `searchParams`).

### Admin

`/admin` is gated behind `/admin/login` with a simple demo cookie set by `lib/admin-actions.ts` (the demo password is the one given in the assignment). The chat posts to `/admin/api/chat`, which returns `401` without the cookie. Store data is read-only.

The admin agent runs commands in a named, persistent Vercel Sandbox with no network access. Data tools save their results there as files, and saved preferences are kept in a file in the same sandbox. All employees share this memory.

### Agent workflows

Model calls and tool steps run in Vercel Workflows, so temporary failures are retried. A return is confirmed as soon as its workflow starts; notification, refund pre-authorization and filing are separate steps, so a retry does not repeat completed ones. Inspect runs with `npx workflow web`.

## Deployment

Deploys to [Vercel](https://vercel.com). In the project's environment variables set `BYPASS_SECRET` (and `AI_GATEWAY_API_KEY` if you are using a provided key instead of Vercel OIDC). `images.remotePatterns` in `next.config.mjs` is whitelisted for the Vercel Blob hosts the API serves product images from — add hostnames there if the API starts returning images from a new domain.
