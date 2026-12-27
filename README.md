# PostSab — Ek Video, Sab Platform Par Schedule Karo 🎬

**PostSab by Nivzora.** Naam chhota hai, Hindi logo ko yaad rahega, aur Google search me unique milega (sirf "OnePost" naam se bahut site hain, isliye naam PostSab rakha).

Prince ka project. Ek jagah video post karo, wohi video saare platform par upload ho jaye — Instagram Reels, YouTube Shorts, Facebook Reels aur Threads. **Ye sirf Prince ke liye nahi hai — koi bhi creator website par free account bana kar apna video schedule/post kar sakta hai.**

> **Sach pehle:** har platform ko ek baar apna account connect karke permission deni padegi. Bina permission koi platform upload nahi karne deta. Ek baar connect ho gaya, phir ek click me sab par jayega. Abhi pehla version hai — page aur system ready hai, platform ek-ek karke connect honge.

## Multi-user: aur log bhi yahin se post kar sakte hain 👥

Website ab multi-user hai — Prince ke alawa aur log bhi yahin se apna video schedule/post kar sakenge:

1. **Homepage public hai** — koi bhi khol kar dekh sakta hai website kya hai, aur **"Free me shuru karo"** dabakar account bana sakta hai.
2. **Signup/Login:** naam, email aur password se account banta hai. Password hash karke store hota hai, plain kabhi nahi. Login ke baad hi dashboard khulta hai.
3. **Har user ka apna dashboard:** uski scheduled videos sirf use dikhti hain, dusre user ko nahi. Cancel bhi sirf apna job kar sakta hai.
4. **"Mere Platform" section:** har user apna Instagram, YouTube, Facebook aur Threads **khud connect karega** — uska connection status uske account ke saath alag store hota hai. Abhi connect setup baaki hai, isliye button par "jald aa raha hai" status aata hai.

> **Public-use wala sach:** dusre logo ke liye asli post chalu karne se pehle har platform ki **app review/audit** lag sakti hai — Meta (Instagram/Facebook/Threads) aur Google (YouTube) dusre logo ke account par post karne wale apps ko pehle check karke permission dete hain. Ye baad ka step hai; abhi foundation (account, dashboard, schedule) ready hai, isliye abhi ye claim nahi hai ki sabke liye post ho jayega.

Hosting par `SESSION_SECRET` env var zaroor set karo (lambi random value), warna har restart par sabko dobara login karna padega.

## 👑 Admin dashboard — kitne log, kon kon use kar raha hai

Prince ko pata chalna chahiye ki kitne log website use kar rahe hain aur kon kon — iske liye **admin dashboard** hai:

1. **Admin banna:** `.env` me (aur Render par env var me) `ADMIN_EMAIL` me **apna email** dalo. Phir website par usi email se signup/login karo — tum admin ban jaoge. Code me email hardcode nahi hai.
2. Admin ko apne dashboard me **"👑 Admin"** link dikhega, ya seedha `/admin` kholo.
3. Admin page par dikhta hai: **kul kitne user, aaj kitne naye aaye, aaj kitne active hue**, kul scheduled/posted video ki ginti, platform ke hisaab se ginti, aur **user list** — har user ka naam, email, signup date, last login, last active, usne kitni video schedule/post ki, aur kaun se platform connect kiye (status).
4. `/admin` sirf admin ke liye hai — aam user ko 403 milta hai, bina login wale ko login page par bhej diya jata hai.

> **🔒 Privacy:** admin sirf naam, email aur activity (signup/last login/video ginti/platform status) dekh sakta hai. **Kisi ka password kabhi nahi dikhta** — hash bhi nahi. Ye baat homepage ke footer me users ko saaf bata bhi di gayi hai, taaki log bharose se account banayein.

### Dusre ko admin kaise banaye 👑

Prince (super-admin) dusre logo ko bhi admin bana sakta hai. Tareeka:

1. Pehle us bande se **PostSab par signup karwao** (uska apna account hona chahiye). Bina account wale ko admin nahi bana sakte — website saaf bolegi "pehle usse signup karwao".
2. Apne admin account se login karke **`/admin`** page kholo.
3. Upar **"👑 Admin banao / hatao"** section me uska **email likho** aur **"Is email ko admin banao"** dabao. Ya neeche **user list** me uske naam ke neeche **"👑 Admin banao"** button dabao.
4. Ho gaya — ab use bhi dashboard me "👑 Admin" link aur `/admin` page dikhega (ginti aur user list). Woh bhi dusro ko admin bana sakta hai.
5. **Admin hatana** ho to user list me uske neeche **"Admin hatao"** button dabao. Ye sirf **super-admin (Prince, `ADMIN_EMAIL` wala)** kar sakta hai.
6. **Suraksha:** super-admin ko koi admin se nahi hata sakta (khud bhi nahi), naya admin dusre admin ko nahi hata sakta, aur koi khud ko admin se nahi hata sakta. Aam user admin page khol hi nahi sakta (403).

### Flow: pehle website account, phir har platform alag se 🔗

Prince ka bola hua flow bilkul aisa hi hai:

1. **Website par apna account banao** — homepage se "Free me shuru karo", naam/email/password dalo, login karo.
2. **YouTube alag se jodo** — dashboard ke "Mere Platform" me YouTube card ka apna **"YouTube connect karo"** button hai.
3. **Instagram alag se jodo** — Instagram card ka apna alag Connect button.
4. **Facebook alag se jodo** — Facebook card ka apna alag Connect button. (Threads ka bhi alag card/button hai.)
5. Har card par status dikhta hai — **Connected nahi hai / Connected** — aur connect hone par us platform ka **account naam** bhi card par dikhega.
6. **Phir ek jagah se schedule karo** — video, title, description, keywords, hashtags daalo, platform tick karo, date/time set karo.

Har user ke connections uske apne account ke saath alag store hote hain — ek user ka YouTube dusre user ko nahi dikhta. Asli OAuth connect (developer app setup) abhi baaki hai, isliye abhi Connect button par "connect setup baaki hai — jald aa raha hai" status aata hai; structure bilkul ready hai.

## Kaise chalaye

Computer par Node.js (v18 ya upar) hona chahiye. Phir:

```bash
npm start
```

Browser me kholo: http://localhost:3000

Video choose karo, title/description/keywords/hashtags likho, platform tick karo, **Publish** dabao. Har platform ka status neeche dikhega.

**Title, description, keywords aur hashtags Prince khud apne paas se dalega — system khud kuch nahi banayega.** Keywords comma se alag likho (YouTube tags banenge), hashtags `#` ke saath ya bina, dono chalega.

## Video schedule kaise kare 🗓️

Ek jagah se saare platform par video schedule kar sakte ho:

1. Video, title, description, keywords, hashtags daalo aur platform tick karo.
2. **"Kab post karna hai?"** me **Schedule karo** chuno.
3. Date aur time choose karo — **time India ke time (IST) ke hisaab se hoga**, chahe server kahin bhi hosted ho.
4. **Schedule Karo** dabao. Video save ho jayegi aur page ke neeche **"Meri Scheduled Videos"** list me dikhegi — title, date/time, platform aur status ke saath.
5. Time aate hi video chune hue saare platform par apne aap post ho jayegi aur status badal jayega. Galti ho jaye to list me **Cancel karo** dabakar scheduled video hata sakte ho.

> **Zaroori note:** schedule tabhi chalega jab website ka server chalu/hosted rahe. Server band ho to us time post nahi hogi — server dobara chalte hi bachi hui scheduled video turant post ho jayegi. Isliye website ko hosting par daalna zaroori hai, taaki server hamesha chalu rahe.

## Render par live karna 🚀

Website phone par khule aur schedule chale, iske liye use Render hosting par live karo. Code ready hai — repo me `render.yaml` file hai, Render use apne aap padh lega.

1. [render.com](https://render.com) par jao aur **Sign up with GitHub** se account banao (wahi GitHub account jisme ye repo hai).
2. Dashboard me **New** dabao, phir **Blueprint** chuno. (Ya **Web Service** bhi chalega — tab runtime Node, build command `npm install`, start command `npm start`, plan Free rakho.)
3. Repo list me **`Prince-`** repo chuno aur **Connect** karo.
4. Service ka naam **postsab** aur plan **Free** dikhega. Deploy ke samay Render **`ADMIN_EMAIL`** poochhega — wahan **apna Gmail** dalo. Yahi Gmail website ka malik (super-admin) hoga, isliye wahi Gmail dalna jo hamesha tumhare paas rahe. (`SESSION_SECRET` Render khud bana dega, kuch dalna nahi hai.)
5. **Deploy** / **Apply** dabao. Kuch minute me website live ho jayegi aur ek URL milega, kuch aisa: `https://postsab-xxxx.onrender.com` — yahi link phone ke browser me khulega.
6. Live website par **usi Gmail se signup** karo jo `ADMIN_EMAIL` me dala tha — tum website ke malik (super-admin) ban jaoge aur `/admin` page khulega.

> **Free plan ki limit, sach pehle:** Render free par server kuch der use na ho to **so jata hai** — agli baar page khulne me 30-60 second lag sakte hain, aur sote hue server par schedule ka time aaye to post late ho sakti hai (server jaagte hi bachi hui scheduled video post ho jayegi). Free par disk bhi **temporary** hoti hai — server restart ho to upload hui videos aur scheduled list (`data/jobs.json`) mit sakti hain. Shuruaat ke liye free theek hai; jab roz ka kaam ban jaye, tab paid plan + disk lene se server hamesha jaaga rahega aur files bhi safe rahengi.

Live URL milte hi use code me placeholder domain `https://postsab.example.com` ki jagah daal do (neeche Google wale section me bataya hai), phir Google Search Console me sitemap submit karo.

## Google par public karna (search me dikhana) 🔍

Website Google search me dikhe, iske liye SEO ki tayyari code me ho gayi hai — page ka title/description, `robots.txt` aur `sitemap.xml` ready hain. Lekin **sach ye hai: website pehle hosting par live hogi (public URL milega), tabhi Google use index karega. Google par aana guarantee nahi hai** — sahi steps follow karne se kuch din me index ho jata hai.

1. **Hosting par live karo** — website ko kisi hosting (jaise Render) par daalo, taaki ek public URL mile jo phone/browser me khule.
2. **Asli domain daalo** — abhi code me placeholder domain `https://postsab.example.com` hai. Asli URL/domain milte hi use teeno jagah badal do: `public/index.html` ke canonical + Open Graph tags me, `public/robots.txt` ki Sitemap line me, aur `public/sitemap.xml` me.
3. **Google Search Console me property add karo** — [search.google.com/search-console](https://search.google.com/search-console) par apni website ka URL daalo aur verification (HTML tag ya DNS) se confirm karo ki website tumhari hai.
4. **Sitemap submit karo** — Search Console ke "Sitemaps" hisse me `sitemap.xml` submit karo. Chaaho to "URL Inspection" me homepage ka URL daalkar "Request indexing" bhi kar do.
5. **Intezaar karo** — Google kuch din me page index karta hai, turant guarantee nahi. Search Console me dikhega kab index hua.

## Platform connect karne ke steps

`.env.example` ko copy karke `.env` banao aur keys wahan daalo. **`.env` kabhi GitHub par push mat karo.**

### YouTube Shorts
1. Google Cloud Console me project banao, **YouTube Data API v3** enable karo.
2. OAuth consent screen + Web client banao — Client ID/Secret `.env` me daalo.
3. Apne channel se login karke refresh token lo, `.env` me daalo.

### Instagram Reels
1. Instagram account **Professional (Creator)** banao aur Facebook Page se link karo.
2. Meta for Developers me app banao, **Instagram Graph API** add karo.
3. Permissions: `instagram_basic`, `instagram_content_publish`.
4. IG user id + access token `.env` me daalo.
5. Note: Instagram API ko video ka **public URL** chahiye — video ko kahin host karna padega.

### Facebook Reels
1. Upar wali Meta app hi chalegi.
2. Apni Page ka access token lo (`pages_manage_posts` permission).
3. Page id + token `.env` me daalo.

### Threads
1. Meta app me **Threads API** add karo.
2. Threads account se login karke user id + token `.env` me daalo.
3. Note: Threads ko bhi video ka public URL chahiye.

## Project structure

```
server.js          — server + upload endpoint
public/index.html  — phone-friendly page (SEO meta ke saath)
public/robots.txt  — Google ko index karne ki permission
public/sitemap.xml — Google ke liye page ki list
adapters/          — har platform ka alag module
  youtube.js  instagram.js  facebook.js  threads.js
uploads/           — upload hui videos yahan aati hain
data/jobs.json     — scheduled videos ki list (GitHub par nahi jati)
.env.example       — keys ke naam (asli keys .env me)
```

## Malikana Haq (Ownership) 👑

**PostSab ka malik sirf Prince (Nivzora) hai.**

- **Code ka copyright** Prince ke paas hai — LICENSE file dekho. Bina Prince ki likhit permission ke code copy karna, badalna, bechna ya apni website me use karna mana hai. Ye open-source nahi hai.
- **GitHub repo ka malik** Prince hai (account: `luckey9264-png`, repo: `Prince-`).
- **Render (hosting) account** Prince ka hai — website wahi se live hoti hai.
- **Domain** jab liya jayega, woh bhi Prince ke naam par hoga.
- **Website ka super-admin** Prince hai — use koi admin se nahi hata sakta.

Dhyaan do:

- Kisi ko website par **admin banana malikana haq nahi deta**. Admin sirf dekh-bhaal karta hai, aur Prince use kabhi bhi admin se hata sakta hai.
- **GitHub aur Render ka password kisi ko mat do** — jiske paas ye password hai, wahi asal me system ka malik ban sakta hai. Admin banana hai to website ke admin page se banao, password dekar nahi.

### Gmail hi malikana pehchan hai ✉️👑

**Jahan Prince ka Gmail, wahan malikana haq.** Ek hi Gmail ko har jagah malik ki pehchan rakho:

- **GitHub** account usi Gmail se, **Render** account usi Gmail se (ya usi GitHub se), **Google Search Console** usi Gmail se, aur **domain** jab lo to woh bhi usi Gmail wale account se.
- Website ke andar malik wahi hai jiska email hosting par **`ADMIN_EMAIL`** me dala Gmail hai — Render par Deploy ke samay Render khud ye Gmail poochhta hai. Phir website par **usi Gmail se signup/login** karo, tum super-admin (malik) ban jaoge. Admin page par malik ka Gmail aadha chhupa dikhta hai, jaise `p***@gmail.com`.
- Asli Gmail code ya public repo me **kabhi mat likho** — woh sirf Render ke env var (`ADMIN_EMAIL`) me rahega, taaki spam/hack ki koshish na ho.

**Gmail ki suraksha hi malikana haq ki suraksha hai:**

- Gmail ka **password majboot** rakho aur kisi ko mat do.
- **2-step verification** (phone par code wala) chalu karo.
- **Recovery number aur recovery email** jodkar rakho — password bhool jao to Gmail wapas mil jaye.
- Sach ye hai: **Gmail kho gaya ya kisi aur ke haath lag gaya, to malikana haq bhi atak jayega** — kyunki GitHub, Render, Search Console, domain, sab usi Gmail se jude hain. Isliye Gmail ko tijori ki chaabi samjho.

## Roadmap

- [x] Page + upload system (pehla version)
- [ ] YouTube connect karke Shorts upload
- [ ] Instagram + Facebook connect
- [ ] Threads connect
- [x] Schedule wala option — ek jagah se saare platform par date/time set karke post
- [x] Google search ke liye SEO tayyari — meta tags, robots.txt, sitemap.xml
- [ ] Hosting par live karke Google Search Console me sitemap submit
- [ ] Upload history aur views ek jagah

Build the system. Keep the soul. — AiQbit
