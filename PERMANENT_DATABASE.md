# Permanent Database Setup (Turso — free)

Problem: Zoho Catalyst lo SQLite file `/tmp` lo untundi, **redeploy cheste data reset**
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

### 3. Zoho Catalyst lo env vars set cheyyi
1. Zoho Catalyst console → project → AppSail → **Environment Variables**.
2. Rendu add cheyyi:
   - `DATABASE_URL` = `libsql://sri-vaishnavi-traders-xxxx.turso.io`
   - `DATABASE_AUTH_TOKEN` = nee token
3. Old `DATABASE_URL=file:...` unte daanni replace cheyyi.
4. **Sync + redeploy** cheyyi.

### 4. Check cheyyi
- Site open chesi login (admin / admin123), Settings save cheyyi, oka purchase save cheyyi.
- Malli redeploy chesi chudu — data undali. Unte permanent DB ready ✅
- Tarvata admin password change cheyyi.

## Notes
- Env vars set cheyyakapothe site ippati laage SQLite file tho pani chestundi (fallback undi, em break avvadhu).
- Turso free plan: 9 GB storage, ee shop ki years saripothundi.
- Token evariki share cheyyaku, GitHub lo commit cheyyaku.
- Client ippatike enter chesina data `/tmp` lo undi — permanent DB ki automatic ga move avvadhu.
  Kotha DB fresh ga start avuthundi, so client real data enter chese mundu ee setup cheyyi.
