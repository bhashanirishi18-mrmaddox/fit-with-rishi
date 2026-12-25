# Fit With Rishi — Official Website (Banner-Free)

Ye tumhari gym website ka standalone version hai. Kisi bhi hosting par daalo,
upar koi "Download Muse" banner nahi aayega — sirf tumhara naam dikhega.
Phone aur PC dono par chalegi, jise link bhejoge uske paas bhi.

## Ismein kya hai
- Landing page + **Explore Gallery & Plans** (naya tab: workout photos, club
  gallery, membership plans, PT packages, coaches)
- **Owner / Trainer** login password se, **Member** login sirf mobile OTP se
- Pehli baar kholne par **Owner Account Setup** — apna naam/mobile/email/password
  set karo, phir plans, trainers, members, fees, attendance, workouts, diets
  khud bharo. Koi demo data nahi hai.
- SMS service judne tak member ka OTP owner dashboard par dikhega, wahan se
  WhatsApp/call par member ko bata do. OTP login screen par kabhi nahi dikhta.

## Local par chalana (apne PC par test)
```
node server.js
```
Phir browser mein `http://localhost:8080` kholo. Node.js 18+ chahiye, koi
`npm install` nahi — zero dependencies hain.

## Render par free deploy (recommended shuruaat)
1. Is folder ko GitHub par ek repository mein upload karo.
2. render.com par free account banao → **New → Web Service** → apni GitHub repo chuno.
3. Settings: Runtime **Node**, Build Command khaali chhodo,
   Start Command: `node server.js`
4. **Environment** mein ye daalo:
   - `SESSION_SECRET` = koi lamba random text (password jaisa, kisi ko mat batao)
5. **Create Web Service** dabao. 2–3 minute mein link milega, jaise
   `https://fit-with-rishi.onrender.com` — yahi tumhara official link hai.
6. Link kholo, Owner Account Setup karo, apna data bharo.

### ⚠️ Free hosting ki 2 sach baatein
1. **Sleep:** Render free par website ~15 minute bina use ke so jati hai.
   Pehla visitor aane par khulne mein 30–60 second lag sakte hain. Paid plan
   (~$7/month) par ye band ho jata hai.
2. **Data reset:** Free plan ki disk temporary hai — redeploy/restart par
   `data/db.json` reset ho sakta hai, matlab bhara hua data ud sakta hai.
   Asal gym data ke liye ek chuno:
   - Render paid plan + **Persistent Disk** jodo aur `DATA_DIR` us disk par
     point karo (sabse asaan), ya
   - Turso / Supabase jaisi free database service (uske liye code mein chhota
     change lagega — Billu se karwa lena).
   Tab tak data ka backup rakhna: owner dashboard se nahi, hosting ke file
   access se `data/db.json` download karke.

## Vercel / Railway note
- **Vercel** static sites ke liye best hai; ye app ek hamesha-chalne-wala
  server hai aur data file mein save karta hai, isliye Vercel par data save
  nahi hoga. Vercel tab use karo jab database bahar (Turso/Supabase) ho.
- **Railway** par bhi chalega: New Project → Deploy from GitHub, start command
  `node server.js`, aur ek **Volume** jodkar `DATA_DIR` volume par point karo
  taaki data safe rahe.

## Apna domain (baad mein)
`fitwithrishi.in` jaisa domain kharido (~₹500–1000/saal), phir Render/Railway
ke **Custom Domain** setting mein jodo. Link phir tumhare naam ka hoga.

## SMS OTP (baad mein)
Asal SMS ke liye MSG91 (ya Twilio) account chahiye, per-SMS kharcha lagta hai.
Account ban jaye toh hosting ke Environment mein `MSG91_AUTH_KEY` aur
`MSG91_TEMPLATE_ID` daal do — OTP khud SMS se jaane lagega, code change nahi
chahiye. `.env.example` dekho.

## Folder structure
- `server.js` — poora backend (API, login, OTP, data save)
- `public/` — website ke pages, photos, design
- `data/` — tumhara asal data (`db.json` + uploaded photos), pehli baar
  chalne par khud ban jata hai
