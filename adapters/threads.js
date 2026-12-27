// Threads adapter — PostSab
// Abhi platform connect nahi hai. Connect karne ke baad publish() me asli API call lagegi.
// meta fields kahan jayenge: post text = meta.description + meta.hashtags[] (space se jodkar).
// meta.title/keywords Threads par alag se nahi jate.
/*
TODO connect steps:
1. Meta for Developers me Threads API product add karo.
2. Threads account se OAuth karke user id + access token lo, .env me daalo.
3. Phir yahan media container -> publish flow lagega. Note: Threads API ko bhi video ka public URL chahiye.
*/
async function publish(videoPath, meta) {
  if (!process.env.THREADS_ACCESS_TOKEN) {
    return { platform: "Threads", status: "not_connected",
      message: "Threads abhi connect nahi hai. README me diye steps se connect karo, phir .env me key daalo." };
  }
  // TODO: yahan Threads ki asli upload API call aayegi.
  return { platform: "Threads", status: "todo",
    message: "Key mil gayi, lekin upload code abhi lagana baaki hai." };
}
module.exports = { publish };
