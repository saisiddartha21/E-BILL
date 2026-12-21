# Vercel Deploy — Sri Vaishnavi Traders (E-BILL)

Zoho free limit ayipoyindi (`FREE_USAGE_LIMIT_REACHED`), anduke site ni
**Vercel** ki move chestunnam. Database **Turso** lone undi, so data/settings
em povu — Vercel lo same env vars pedithe ade data continue avuthundi.
Code ready: `vercel.json` (Mumbai region `bom1`, Turso Mumbai ki daggara),
Node 26, build lo `prisma generate` automatic.

## Mundu ready pettuko (2 minutes)

Ee 3 values kavali. **Chat lo / GitHub lo eppudu pampaku** — direct ga
Vercel env vars lone paste cheyyi:

| Name | Value |
|---|---|
| `DATABASE_URL` | Turso URL — `libsql://...turso.io` (Zoho env lo unna ade) |
| `DATABASE_AUTH_TOKEN` | Turso token (Zoho env lo unna ade) |
| `AUTH_SECRET` | Long random secret, 32+ characters (kothadi pettina ok, andarini okkasari logout chestundi) |

- `DATABASE_URL` tappakunda `libsql://` tho start avvali.
  `file:./prisma/dev.db` pedithe Vercel lo data save avvadhu / reset avuthundi.
- Values chuttu quotes (`"..."`) pettaku, mundu/venaka spaces undakudadhu.
- Turso token mundu chat lo pampav kada — Vercel deploy ayyaka Turso lo
  **kotha token create chesi**, Vercel env lo replace chesi redeploy chesi,
  tarvata old token delete cheyyi. New token chat lo pampaku.

## Deploy steps (mobile lone cheyyachu, 5 minutes)

1. https://vercel.com ki velli **Sign Up / Log In** — **Continue with GitHub**
   (nee `saisiddartha21` account).
2. **Add New… → Project** tap cheyyi.
3. List lo `E-BILL` repo daggara **Import** tap cheyyi.
   Repo kanipinchakapothe: **Adjust GitHub App Permissions** → E-BILL repo
   select chesi save chesi malli ra.
4. Import screen lo:
   - **Framework Preset:** Next.js (automatic ga vastundi, marchaku)
   - **Root Directory:** `./` (marchaku)
   - **Build Command:** default / `npm run build` (marchaku — Prisma
     generate indulo ne undi)
5. **Deploy tap chese mundu**, ade screen lo **Environment Variables**
   open chesi paina 3 vars add cheyyi (Name + Value, okkokkati **Add**).
   Environment: **Production** tick undali (Preview kuda unte ok).
6. **Deploy** tap cheyyi. 2–4 minutes paduthundi.
7. "Congratulations" vachaka **Continue to Dashboard** → paina unde
   `https://<project-name>.vercel.app` link open cheyyi.

## Deploy ayyaka check cheyyi (client ki iche mundu)

- [ ] Login avuthunda? (admin login — password marchipothe cheppu)
- [ ] Dashboard, Products, Stock, Reports error lekunda open avuthunnaya?
- [ ] Settings save chesi page refresh cheste values unnaya?
      (Unte Turso connect ayinatte ✅)
- [ ] Oka invoice open chesi **PDF download** — blank kakunda full invoice
      ravali. Print kuda chudu (logo, CGST/SGST, QR, stamp).
- [ ] Purchase → PDF upload → products vastunnaya chudu.
- [ ] WhatsApp share button message ready ga testunda chudu.
- [ ] Anni ok ayyaka: Settings lo client details (address, GSTIN, bank,
      UPI, signature) fill cheyyi, test data unte **Reset All Data**,
      admin password change cheyyi — tarvata ne client ki ivvu.

## Tarvata updates ela?

Zoho la **Sync button ledhu**. Code GitHub `main` ki push ayithe Vercel
**automatic ga redeploy** chestundi. Env var marchinappudu matram
Deployments → ⋯ → **Redeploy** cheyyali.

## Problem vaste

| Error | Reason / Fix |
|---|---|
| Build fail: `DATABASE_URL` not found / Prisma error | Env vars add cheyyaledhu leda Production tick ledhu. Settings → Environment Variables lo add chesi Redeploy. |
| Login page blink / refresh loop | Old cookie. Incognito lo open cheyyi leda browser cookies clear cheyyi. `AUTH_SECRET` marchina kuda okkasari ila avuthundi. |
| Login avuthundi kani data save avvatledhu / reset avuthundi | `DATABASE_URL` `file:` tho undi. `libsql://` Turso URL petti Redeploy. |
| Database / auth error anni pages lo | `DATABASE_AUTH_TOKEN` tappu leda old token delete chesav. Turso lo kotha token create chesi Vercel env lo replace chesi Redeploy. |
| 404 vastundi | Root Directory marchav. Project Settings → General → Root Directory `./` petti Redeploy. |
| PDF download blank / timeout | Malli try cheyyi; repeat ayithe screenshot pampu. |

## Domain (tarvata, optional)

- Free ga `*.vercel.app` link vastundi. Project name marchithe link kuda
  neat ga maruthundi: Project Settings → General → Project Name.
- Own domain (`.in` / `.com`) konnaka: Project → **Settings → Domains** →
  domain add chesi, Vercel chupinche DNS records domain site lo pedithe
  connect avuthundi, SSL automatic.
- Note: Vercel free (Hobby) plan personal use kosam. Client shop ki
  long-term commercial ga vadithe Pro plan / maintenance charge gurinchi
  client tho mundu matladu.

## Gurthu pettuko

- Zoho site (`onslate.in`) inka vadaku — akkada enter chesina data
  Vercel/Turso ki radhu.
- Token, password, `AUTH_SECRET` chat lo pampaku, GitHub lo commit cheyyaku.
- Data antha Turso lo safe; Vercel redeploy chesina povadhu.
