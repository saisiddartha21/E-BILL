# Render Deploy — Sri Vaishnavi Traders (E-BILL)

Zoho free limit ayipoyindi, Vercel lo kuda deploy avvatledhu, anduke site ni
**Render** ki move chestunnam. Database **Turso** lone undi, so data/settings
em povu — Render lo same env vars pedithe ade data continue avuthundi.
Code ready: `render.yaml` (Singapore region, India/Turso Mumbai ki daggara),
Node 26, build lo `prisma generate` automatic.

## Mundu ready pettuko (2 minutes)

Ee 3 values kavali. **Chat lo / GitHub lo eppudu pampaku** — direct ga
Render env vars lone paste cheyyi:

| Name | Value |
|---|---|
| `DATABASE_URL` | Turso URL — `libsql://...turso.io` (Zoho env lo unna ade) |
| `DATABASE_AUTH_TOKEN` | Turso token (Zoho env lo unna ade) |
| `AUTH_SECRET` | Long random secret, 32+ characters (kothadi pettina ok, andarini okkasari logout chestundi) |

- `DATABASE_URL` tappakunda `libsql://` tho start avvali.
  `file:./prisma/dev.db` pedithe Render lo data save avvadhu / reset avuthundi.
- Values chuttu quotes (`"..."`) pettaku, mundu/venaka spaces undakudadhu.
- Turso token mundu chat lo pampav kada — Render deploy ayyaka Turso lo
  **kotha token create chesi**, Render env lo replace chesi redeploy chesi,
  tarvata old token delete cheyyi. New token chat lo pampaku.

## Deploy steps (mobile lone cheyyachu, 5 minutes)

1. https://render.com ki velli **Get Started / Sign In** —
   **GitHub** tho login cheyyi (nee `saisiddartha21` account).
2. Dashboard lo **New +** tap chesi **Blueprint** select cheyyi.
3. **Connect a repository** lo `E-BILL` repo select chesi **Connect** cheyyi.
   Repo kanipinchakapothe: **Configure account** → GitHub lo E-BILL repo ki
   permission ichi malli ra.
4. Render `render.yaml` chadivi service details chupistundi
   (name: `sri-vaishnavi-traders`, plan: **Free**). Blueprint name adigithe
   `e-bill` ani petti **Apply** tap cheyyi.
5. Apply chese mundu / appudu Render **3 env vars values aduguthundi**
   (`DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `AUTH_SECRET`) — paina ready
   pettukunna values paste cheyyi. Okkati kuda blank vadalaku.
6. **Apply / Create** tap cheyyi. Build 3–6 minutes paduthundi —
   **Logs** lo `Your service is live` ani vache varaku wait cheyyi.
7. Service page paina unde `https://sri-vaishnavi-traders.onrender.com`
   link open cheyyi. (Name already evaraina teesukunte link venaka konni
   extra letters vastayi, adi normal ye.)

### Blueprint option kanipinchakapothe (manual way)

**New + → Web Service** → `E-BILL` repo connect chesi:

- **Name:** `sri-vaishnavi-traders`
- **Region:** Singapore
- **Branch:** `main`
- **Runtime:** Node
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Instance Type:** Free
- **Environment Variables** lo paina 3 vars add chesi
  **Create Web Service** tap cheyyi.

## Free plan gurinchi okka important vishayam

- Render free service **15 minutes evaru open cheyyakapothe sleep** avuthundi.
  Tarvata first time open cheste **30–60 seconds** loading paduthundi,
  tarvata normal speed ye. Data em povadhu (Turso lo safe).
- Client ki iche mundu ee vishayam cheppu. Shop lo daily vadetappudu
  slow anipisthe paid plan ki upgrade cheyyachu — adi maintenance
  charge lo kalipi client tho matladu.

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

Zoho la **Sync button ledhu**. Code GitHub `main` ki push ayithe Render
**automatic ga redeploy** chestundi. Env var marchinappudu matram service
page lo **Manual Deploy → Deploy latest commit** cheyyali.

## Problem vaste

| Error | Reason / Fix |
|---|---|
| Build fail: `DATABASE_URL` not found / Prisma error | Env vars add cheyyaledhu leda value blank. Service → **Environment** lo 3 vars check chesi Manual Deploy. |
| Build fail: Node version error | Logs screenshot pampu, `render.yaml` lo version set chestha. |
| Site open avvadaniki chala time / 502 | Free service sleep nunchi lechuthundi. 1 minute wait chesi refresh cheyyi. |
| Login page blink / refresh loop | Old cookie. Incognito lo open cheyyi leda browser cookies clear cheyyi. `AUTH_SECRET` marchina kuda okkasari ila avuthundi. |
| Login avuthundi kani data save avvatledhu / reset avuthundi | `DATABASE_URL` `file:` tho undi. `libsql://` Turso URL petti redeploy. |
| Database / auth error anni pages lo | `DATABASE_AUTH_TOKEN` tappu leda old token delete chesav. Turso lo kotha token create chesi Render env lo replace chesi redeploy. |
| PDF download blank / timeout | Service sleep nunchi lechina tarvata malli try cheyyi; repeat ayithe screenshot pampu. |

## Domain (tarvata, optional)

- Free ga `*.onrender.com` link vastundi.
- Own domain (`.in` / `.com`) konnaka: Service → **Settings →
  Custom Domains** → domain add chesi, Render chupinche DNS record
  domain site lo pedithe connect avuthundi, SSL automatic.

## Gurthu pettuko

- Zoho (`onslate.in`) / Vercel old links inka vadaku — akkada enter chesina
  data Render/Turso ki radhu. Client ki kotha Render link ye ivvu.
- Token, password, `AUTH_SECRET` chat lo pampaku, GitHub lo commit cheyyaku.
- Data antha Turso lo safe; Render redeploy chesina, sleep ayina povadhu.
