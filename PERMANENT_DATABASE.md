# Permanent Database Setup (Turso — free)

> Site ippudu **Vercel** lo deploy avuthundi — full steps `VERCEL_DEPLOY.md` lo unnayi.
> Ee file kevalam Turso database setup kosam.

Problem: Serverless hosting (Vercel) lo SQLite file `/tmp` lo untundi, **redeploy cheste data reset**
avuthundi. Solution: free Turso cloud database. Okkasari set cheste data eppudu safe,
enni sarlu redeploy chesina povadhu. Code already ready — kevalam account + env vars.

## Steps (10 minutes, okkasari matrame)

### 1. Turso account + database create cheyyi
1. https://turso.tech ki velli **Sign up** (GitHub/Google tho free).
2. Dashboard → **Create Database** → name: `sri-vaishnavi-traders` → region daggaradi (Mumbai/Singapore) → Create.
3. Database open cheste **URL** kanipistundi: `libsql://sri-vaishnavi-traders-xxxx.turso.io` — copy cheyyi.
4. **Create Token** / Auth Tokens → token create chesi copy cheyyi (okkate sari kanipistundi).

### 2. Tables create cheyyi (one command)
Repo folder lo terminal lo:

```bash
DATABASE_URL="libsql://sri-vaishnavi-traders-xxxx.turso.io" \
DATABASE_AUTH_TOKEN="<nee-token>" \
node scripts/turso-init.mjs
```

Idi 20 tables + admin/staff users + 3 default suppliers + categories create chestundi.
Malli run chesina problem ledhu (safe).

### 3. Vercel lo env vars set cheyyi
1. Vercel → project → **Settings → Environment Variables**.
2. Rendu add cheyyi:
   - `DATABASE_URL` = `libsql://sri-vaishnavi-traders-xxxx.turso.io`
   - `DATABASE_AUTH_TOKEN` = nee token
3. Old `DATABASE_URL=file:...` unte daanni replace cheyyi.
4. **Redeploy** cheyyi (Deployments → ⋯ → Redeploy).

### 4. Check cheyyi
- Site open chesi login (admin / admin123), Settings save cheyyi, oka purchase save cheyyi.
- Malli redeploy chesi chudu — data undali. Unte permanent DB ready ✅
- Tarvata admin password change cheyyi.

## Notes
- Env vars set cheyyakapothe Vercel lo data save avvadhu / reset avuthundi — `DATABASE_URL` tappakunda `libsql://` undali, `file:` kadhu.
- Turso free plan: 9 GB storage, ee shop ki years saripothundi.
- Token evariki share cheyyaku, GitHub lo commit cheyyaku.
- Turso DB already set ayyi unte, Vercel ki move ayina ade data continue avuthundi (same env vars vadali).
