# OnePost — Ek Video, Sab Platform 🎬

Prince ka project. Ek jagah video post karo, wohi video saare platform par upload ho jaye — Instagram Reels, YouTube Shorts, Facebook Reels aur Threads.

> **Sach pehle:** har platform ko ek baar apna account connect karke permission deni padegi. Bina permission koi platform upload nahi karne deta. Ek baar connect ho gaya, phir ek click me sab par jayega. Abhi pehla version hai — page aur system ready hai, platform ek-ek karke connect honge.

## Kaise chalaye

Computer par Node.js (v18 ya upar) hona chahiye. Phir:

```bash
npm start
```

Browser me kholo: http://localhost:3000

Video choose karo, title/description/keywords/hashtags likho, platform tick karo, **Publish** dabao. Har platform ka status neeche dikhega.

**Title, description, keywords aur hashtags Prince khud apne paas se dalega — system khud kuch nahi banayega.** Keywords comma se alag likho (YouTube tags banenge), hashtags `#` ke saath ya bina, dono chalega.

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
public/index.html  — phone-friendly page
adapters/          — har platform ka alag module
  youtube.js  instagram.js  facebook.js  threads.js
uploads/           — upload hui videos yahan aati hain
.env.example       — keys ke naam (asli keys .env me)
```

## Roadmap

- [x] Page + upload system (pehla version)
- [ ] YouTube connect karke Shorts upload
- [ ] Instagram + Facebook connect
- [ ] Threads connect
- [ ] Schedule wala option (roz subah 8 / shaam 7)
- [ ] Upload history aur views ek jagah

Build the system. Keep the soul. — AiQbit
