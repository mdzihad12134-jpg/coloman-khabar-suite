# চলমান খবর সন্দ্বীপ — সব ডিভাইসের অ্যাপ (Android, Windows, Mac, iPhone)

একটি GitHub রিপোজিটরিতেই পুরো সিস্টেমটি সাজানো আছে! এই ফোল্ডারটি GitHub-এ পুশ করলেই **অটোমেটিক** নিচের সব ফাইল তৈরি হয়ে যাবে:

| ডিভাইস | তৈরি হওয়া ফাইল | কী করবে? |
|---|---|---|
| **Android ফোন** | `ColomanKhabarLive.apk` | কোনো PC/OBS ছাড়াই সরাসরি ফোন থেকে Facebook (`RTMPS`) ও YouTube (`RTMP`) লাইভ, লোগো, স্কোরবোর্ড, `GOAL!/4/6/REPLAY`, লোকাল `.mp4` রেকর্ডিং, এবং **রিমোট স্কোরার সিঙ্ক**! |
| **Windows PC** | `Coloman Khabar Sandwip Setup.exe` ও Portable `.exe` | ক্লিক করলেই ডেস্কটপ স্টুডিও + ফটোকার্ড + VS ফিক্সচার + ই-পেপার + OBS ওভারলে চালু! |
| **Mac (Apple Silicon ও Intel)** | `Coloman Khabar Sandwip.dmg` ও `.zip` | Mac-এ ইনস্টল করলেই ফুল স্টুডিও + লোকাল সার্ভার চালু! |
| **iPhone (iOS)** | **Safari PWA (ফ্রি — App Store ছাড়াই!)** | `web/` ফোল্ডারটি যেকোনো HTTPS হোস্টিংয়ে (বা লোকাল সার্ভারে) খুলে Safari → **Share → Add to Home Screen** চাপলেই অ্যাপের মতো আইকন হয়ে বসবে! *(উল্লেখ্য: Apple-এর নিয়মে পেইড \$99/বছর Developer Account ছাড়া সাধারণ iPhone-এ বাইরের `.ipa` ইনস্টল করা যায় না — তাই `journalist.bd`-এর মতোই iPhone-এ PWA ব্যবহার করা হয়।)* |

## ১-ক্লিকে GitHub Actions থেকে `.apk`, `.exe`, `.dmg` বানানোর নিয়ম
1. GitHub-এ একটি নতুন রিপোজিটরি খুলুন (যেমন: `coloman-khabar-suite`)।
2. এই ফোল্ডারটি পুশ করুন:
   ```bash
   git remote add origin https://github.com/<আপনার-ইউজারনেম>/coloman-khabar-suite.git
   git push -u origin main
   ```
3. GitHub-এর **Actions** ট্যাবে যান → **`Build All Platforms`** শেষ হলে (~৪–৬ মিনিট) নিচে **Artifacts** থেকে:
   - **`ColomanKhabar-Android-APK`**
   - **`ColomanKhabar-Windows-EXE`**
   - **`ColomanKhabar-Mac-DMG`**
   ডাউনলোড করে ব্যবহার করুন!
