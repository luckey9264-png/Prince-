// YouTube Shorts adapter — OnePost
// Abhi platform connect nahi hai. Connect karne ke baad publish() me asli API call lagegi.
// meta fields kahan jayenge: meta.title -> video title, meta.description -> description,
// meta.keywords[] -> tags (YouTube keywords), meta.hashtags[] -> description ke end me.
/*
TODO connect steps:
1. Google Cloud Console me project banao, YouTube Data API v3 enable karo.
2. OAuth consent screen + Web client banao, Client ID/Secret .env me daalo.
3. Apne channel se OAuth login karke refresh token lo, .env me daalo.
4. Phir yahan videos.insert (resumable upload) call lagegi.
*/
async function publish(videoPath, meta) {
  if (!process.env.YOUTUBE_REFRESH_TOKEN) {
    return { platform: "YouTube Shorts", status: "not_connected",
      message: "YouTube Shorts abhi connect nahi hai. README me diye steps se connect karo, phir .env me key daalo." };
  }
  // TODO: yahan YouTube Shorts ki asli upload API call aayegi.
  return { platform: "YouTube Shorts", status: "todo",
    message: "Key mil gayi, lekin upload code abhi lagana baaki hai." };
}
module.exports = { publish };
