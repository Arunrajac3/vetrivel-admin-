# Instagram Reel renderer (GitHub Actions)

Admin panel → 🎬 Reel Creator → **Reel JSON download**. Then:

1. GitHub repo `vetrivel-admin-` → `reels/inbox/` → **Add file → Upload files** → drop the `reel-*.json`
   → Commit. (Upload-ஆனதும் workflow automatically run ஆகும்.)
2. **Actions** tab → **Render Instagram Reels** → latest run → **Artifacts** → `reel-mp4-N` download.
3. MP4-ஐ Instagram app-ல் manual upload பண்ணுங்க.

Notes
- ஒரு Reel render ஆக ~1–3 நிமிடம். Artifacts 14 நாள் வரை இருக்கும்.
- Private repo ஆக இருந்தால் GitHub Actions free minutes (மாதம் 2000) உள்ளது.
- `assets/font_bold.ttf` தற்போது Regular font copy. Noto Sans Tamil Bold file கிடைத்தால் அதை இங்கே வைக்கவும்.
- Renderer: `question_reel.py` (1080×1920, 24 fps, questions + follow card).
