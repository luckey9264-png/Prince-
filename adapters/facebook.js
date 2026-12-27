// Facebook Reels adapter — OnePost
// Abhi platform connect nahi hai. Connect karne ke baad publish() me asli API call lagegi.
// meta fields kahan jayenge: caption/description = meta.description + meta.hashtags[] (space se jodkar),
// meta.title -> video title jahan API de.
/*
TODO connect steps:
1. Meta for Developers me app banao (wahi app Instagram wali chalegi).
2. Apni Facebook Page ke liye Page access token lo, permissions: pages_manage_posts, pages_read_engagement.
3. Page id + token .env me daalo.
4. Phir yahan Page video/Reels upload API call lagegi.
*/
async function publish(videoPath, meta) {
  if (!process.env.FACEBOOK_PAGE_ACCESS_TOKEN) {
    return { platform: "Facebook Reels", status: "not_connected",
      message: "Facebook Reels abhi connect nahi hai. README me diye steps se connect karo, phir .env me key daalo." };
  }
  // TODO: yahan Facebook Reels ki asli upload API call aayegi.
  return { platform: "Facebook Reels", status: "todo",
    message: "Key mil gayi, lekin upload code abhi lagana baaki hai." };
}
module.exports = { publish };
