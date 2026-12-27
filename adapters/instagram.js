// Instagram Reels adapter — PostSab
// Abhi platform connect nahi hai. Connect karne ke baad publish() me asli API call lagegi.
// meta fields kahan jayenge: caption = meta.description + meta.hashtags[] (space se jodkar).
// meta.title/keywords Instagram par alag se nahi jate (chaho to description ki pehli line title).
/*
TODO connect steps:
1. Instagram account ko Professional (Creator/Business) banao aur Facebook Page se link karo.
2. Meta for Developers me app banao, Instagram Graph API product add karo.
3. Permissions lo: instagram_basic, instagram_content_publish, pages_show_list.
4. IG user id + long-lived access token .env me daalo.
5. Phir yahan media container -> publish flow lagega. Note: Instagram API ko video ka public URL chahiye hota hai, isliye uploads ko kahin host karna padega.
*/
async function publish(videoPath, meta) {
  if (!process.env.INSTAGRAM_ACCESS_TOKEN) {
    return { platform: "Instagram Reels", status: "not_connected",
      message: "Instagram Reels abhi connect nahi hai. README me diye steps se connect karo, phir .env me key daalo." };
  }
  // TODO: yahan Instagram Reels ki asli upload API call aayegi.
  return { platform: "Instagram Reels", status: "todo",
    message: "Key mil gayi, lekin upload code abhi lagana baaki hai." };
}
module.exports = { publish };
