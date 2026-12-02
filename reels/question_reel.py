"""Question / MCQ Reel renderer (multi-question). 1080x1920, 24 fps, MP4 via FFmpeg.

Input JSON: {"questions": [ {topic, question, options[4], answer(0-3), explanation}, ... ]}
(A single question object with a top-level "question" key is also accepted.)
Sequence: logo intro -> each question (reveal, options, 3-2-1, answer, explanation)
          -> last question fades out -> Follow card (logo + @vetriveltnpsc).
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 24
NAVY, BLUE, GOLD, WHITE, INK = (12, 42, 92), (31, 79, 209), (214, 168, 74), (255, 255, 255), (20, 25, 42)
PAPER, GREEN = (243, 239, 230), (30, 122, 69)
HANDLE = "@vetriveltnpsc"
HERE = os.path.dirname(os.path.abspath(__file__))

INTRO_T = 1.5          # logo intro
QD = 13.0              # seconds per question block
OUTRO_T = 4.0          # follow card
FADE_T = 0.8           # question fade-out before outro

def font(path, size):
    return ImageFont.truetype(os.path.join(HERE, path), size)

REG, BOLD = "assets/font_regular.ttf", "assets/font_bold.ttf"
LOGO = Image.open(os.path.join(HERE, "assets/logo_full.png")).convert("RGBA")
LOGO_SM = LOGO.copy(); LOGO_SM.thumbnail((300, 300))
LOGO_BIG = LOGO.copy(); LOGO_BIG.thumbnail((620, 620))

def ease(t):
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3

def wrap_lines(d, text, f, max_w):
    out = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split():
            trial = (cur + " " + w).strip()
            if d.textlength(trial, font=f) <= max_w: cur = trial
            else: out.append(cur); cur = w
        out.append(cur)
    return out

def fit_font(d, text, path, sizes, width, max_h, gap):
    for sz in sizes:
        f = font(path, sz); lines = wrap_lines(d, text, f, width)
        if len(lines) * (sz + gap) <= max_h: return f, lines
    f = font(path, sizes[-1]); return f, wrap_lines(d, text, f, width)[:max_h // (sizes[-1] + gap)]

def base():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 14), fill=NAVY); d.rectangle((0, 14, W, 20), fill=GOLD)
    d.rectangle((0, H - 120, W, H), fill=NAVY)
    d.text((W // 2, H - 60), "தொடர்ந்து பயிற்சி செய் | வெற்றி நிச்சயம்!", font=font(BOLD, 40), fill=WHITE, anchor="mm")
    wm = LOGO_SM.copy(); wm.putalpha(wm.getchannel("A").point(lambda a: int(a * 0.10)))
    img.paste(wm, (W - wm.width - 40, 60), wm)
    return img

def question_frame(q, t, last):
    """t = local time inside this question block (0 .. QD)."""
    img = base(); d = ImageDraw.Draw(img)
    f_topic = font(BOLD, 40); f_b = font(REG, 46); f_o = font(BOLD, 52); f_s = font(BOLD, 40)
    y = 170
    d.text((70, y), q.get("topic", "TNPSC QUESTION"), font=f_topic, fill=BLUE); y += 70
    f_q, qlines = fit_font(d, q["question"], BOLD, [64, 58, 52, 48, 44, 40], W - 140, 700, 18)
    qstep = f_q.size + 18
    for ln in qlines:
        d.text((70, y), ln, font=f_q, fill=INK); y += qstep
    y += 40
    opts_y = y; opts_bottom = opts_y + 4 * 132
    labels = "ABCD"
    countdown = 3 - int(t - 5.5) if 5.5 <= t < 8.5 else None
    answer_on = t >= 8.5
    for i, opt in enumerate(q["options"]):
        if t < 2.5: break
        if ease((t - 2.5 - i * 0.15) / 0.5) <= 0: continue
        top = opts_y + i * 132
        fill, border = (255, 255, 255), BLUE
        if answer_on:
            if i == q["answer"]: fill, border = (227, 241, 231), GREEN
            else: fill, border = (250, 250, 250), (200, 200, 200)
        d.rounded_rectangle((70, top, W - 70, top + 114), radius=18, fill=fill, outline=border, width=3)
        is_ans = answer_on and i == q["answer"]
        d.ellipse((96, top + 22, 156, top + 82), fill=GREEN if is_ans else NAVY)
        d.text((126, top + 52), labels[i], font=f_s, fill=WHITE, anchor="mm")
        for k, ln in enumerate(wrap_lines(d, opt, f_b, W - 260)[:2]):
            d.text((190, top + 22 + k * 48), ln, font=f_b, fill=INK)
    if countdown is not None:
        cy = opts_bottom + 150
        d.ellipse((W // 2 - 110, cy - 110, W // 2 + 110, cy + 110), fill=BLUE)
        d.text((W // 2, cy), str(countdown), font=font(BOLD, 160), fill=WHITE, anchor="mm")
    if answer_on:
        ay = opts_bottom + 40
        d.text((70, ay), f"சரியான விடை: {labels[q['answer']]}", font=f_o, fill=GREEN)
        ey = ay + 74
        if t >= 10.5:
            d.text((70, ey), "விளக்கம்", font=f_s, fill=BLUE); ey += 62
            avail = H - 150 - ey
            f_e, elines = fit_font(d, q.get("explanation", ""), REG, [46, 42, 38, 34], W - 140, avail, 14)
            for ln in elines:
                d.text((70, ey), ln, font=f_e, fill=INK); ey += f_e.size + 14
    # fade-out at the end of the last question (blend towards paper)
    if last and t > QD - FADE_T:
        a = ease((t - (QD - FADE_T)) / FADE_T)
        img = Image.blend(img, Image.new("RGB", (W, H), PAPER), a)
    return img

def outro_frame(t):
    img = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 14), fill=NAVY); d.rectangle((0, 14, W, 20), fill=GOLD)
    d.rectangle((0, H - 120, W, H), fill=NAVY)
    a = ease(t / 0.9)
    logo = LOGO_BIG.copy(); logo.putalpha(logo.getchannel("A").point(lambda x: int(x * a)))
    img.paste(logo, ((W - logo.width) // 2, 380), logo)
    fa = int(255 * ease((t - 0.8) / 0.6))
    if fa > 0:
        col = tuple(int(c * ease((t - 0.8) / 0.6) + p * (1 - ease((t - 0.8) / 0.6))) for c, p in zip(NAVY, PAPER))
        d.text((W // 2, 1080), "வேலுடன் வெற்றியை நோக்கி.", font=font(BOLD, 50), fill=col, anchor="mm")
        d.text((W // 2, 1190), "Follow for daily TNPSC practice", font=font(REG, 38), fill=INK, anchor="mm")
    fb = ease((t - 1.6) / 0.6)
    if fb > 0:
        col = tuple(int(c * fb + p * (1 - fb)) for c, p in zip(BLUE, PAPER))
        d.rounded_rectangle((W // 2 - 300, 1290, W // 2 + 300, 1400), radius=40, fill=col)
        d.text((W // 2, 1345), f"Follow {HANDLE}", font=font(BOLD, 48), fill=WHITE, anchor="mm")
    d.text((W // 2, H - 60), "தொடர்ந்து பயிற்சி செய் | வெற்றி நிச்சயம்!", font=font(BOLD, 40), fill=WHITE, anchor="mm")
    return img

def intro_frame(t):
    img = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 14), fill=NAVY); d.rectangle((0, 14, W, 20), fill=GOLD)
    d.rectangle((0, H - 120, W, H), fill=NAVY)
    a = ease(t / 0.8)
    logo = LOGO_BIG.copy(); logo.putalpha(logo.getchannel("A").point(lambda x: int(x * a)))
    img.paste(logo, ((W - logo.width) // 2, 560), logo)
    d.text((W // 2, 1290), "வேலுடன் வெற்றியை நோக்கி.", font=font(BOLD, 50), fill=NAVY, anchor="mm")
    return img

def total_duration(n):
    return INTRO_T + n * QD + OUTRO_T

def frame_at(questions, time_s):
    if time_s < INTRO_T:
        return intro_frame(time_s)
    rel = time_s - INTRO_T
    for idx, q in enumerate(questions):
        if rel < QD:
            return question_frame(q, rel, last=(idx == len(questions) - 1))
        rel -= QD
    return outro_frame(rel)

def render(questions, out_path):
    tmp = os.path.join(HERE, "out", "frames"); os.makedirs(tmp, exist_ok=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    n = int(total_duration(len(questions)) * FPS)
    for i in range(n):
        frame_at(questions, i / FPS).save(os.path.join(tmp, f"f{i:05d}.png"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS),
                    "-i", os.path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                    "-crf", "18", "-movflags", "+faststart", out_path], check=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    return out_path

def load_questions(path):
    data = json.load(open(path, encoding="utf-8"))
    qs = data["questions"] if "questions" in data else [data]
    for q in qs:
        assert len(q["options"]) == 4 and 0 <= q["answer"] <= 3, "each question needs 4 options and answer 0-3"
    return qs

if __name__ == "__main__":
    print(render(load_questions(sys.argv[1]), sys.argv[2]))
