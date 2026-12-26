#!/usr/bin/env python3
"""Post 10 daily Vetrivel TNPSC quiz polls to the official Telegram channel."""
import datetime as dt
import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

REPO_RAW = "https://raw.githubusercontent.com/Arunrajac3/vetrivel-admin-/main"
TEST_FILES = [f"data/mock-tests/mock-test-{i:02d}.json" for i in range(1, 11)]
CHANNEL = os.environ.get("TELEGRAM_CHANNEL_ID", "@vetriveltnpscchannel")
TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TZ = ZoneInfo("Asia/Kolkata")
DAILY_COUNTS = {"தமிழ்": 4, "பொது அறிவு": 4, "கணிதம் / திறனறிவு": 2}
MAX_QUESTION = 300
MAX_OPTION = 100
MAX_EXPLANATION = 200


def fetch_json(path):
    request = urllib.request.Request(
        f"{REPO_RAW}/{path}",
        headers={"User-Agent": "VetrivelTNPSC-DailyQuiz/1.0"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def telegram(method, payload):
    url = f"https://api.telegram.org/bot{TOKEN}/{method}"
    body = urllib.parse.urlencode(payload).encode("utf-8")
    request = urllib.request.Request(url, data=body)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Telegram {method} failed: {detail}") from exc
    if not result.get("ok"):
        raise RuntimeError(f"Telegram {method} failed: {result}")
    return result["result"]


def shorten(value, limit):
    value = " ".join(str(value or "").split())
    if len(value) <= limit:
        return value
    return value[: limit - 1].rstrip() + "…"


def build_pools():
    pools = {section: [] for section in DAILY_COUNTS}
    seen = set()
    for path in TEST_FILES:
        questions = fetch_json(path)
        for q in questions:
            section = q.get("section")
            qid = q.get("id")
            if section not in pools or qid in seen or q.get("active") is False:
                continue
            options = q.get("options")
            answer = q.get("correctAnswerIndex")
            if (
                not q.get("questionText")
                or not isinstance(options, list)
                or len(options) != 4
                or not isinstance(answer, int)
                or answer < 0
                or answer > 3
                or not q.get("explanation")
            ):
                continue
            pools[section].append(q)
            seen.add(qid)
    for section, needed in DAILY_COUNTS.items():
        if len(pools[section]) < needed:
            raise RuntimeError(
                f"Not enough valid questions for {section}: {len(pools[section])}"
            )
    return pools


def select_daily_questions(pools, today):
    # Deterministic rotating windows prevent repeats until each section's pool cycles.
    epoch = dt.date(2026, 1, 1)
    day_number = (today - epoch).days
    selected = []
    for section, count in DAILY_COUNTS.items():
        pool = pools[section]
        start = (day_number * count) % len(pool)
        chosen = [pool[(start + i) % len(pool)] for i in range(count)]
        selected.extend((section, q) for q in chosen)
    rng = random.Random(today.isoformat())
    rng.shuffle(selected)
    return selected


def post_quiz(section, question, number):
    original_options = question["options"]
    correct_text = original_options[question["correctAnswerIndex"]]
    indexed = list(enumerate(original_options))
    random.Random(f'{dt.datetime.now(TZ).date()}:{question["id"]}').shuffle(indexed)
    shuffled_options = [shorten(option, MAX_OPTION) for _, option in indexed]
    correct_option_id = next(
        i for i, (original_index, _) in enumerate(indexed)
        if original_index == question["correctAnswerIndex"]
    )
    title = f"{number}/10 · {section}\n{question['questionText']}"
    explanation = shorten(question["explanation"], MAX_EXPLANATION)
    payload = {
        "chat_id": CHANNEL,
        "question": shorten(title, MAX_QUESTION),
        "options": json.dumps(shuffled_options, ensure_ascii=False),
        "type": "quiz",
        "correct_option_id": correct_option_id,
        "explanation": explanation,
        "is_anonymous": "true",
        "allows_multiple_answers": "false",
    }
    telegram("sendPoll", payload)


def main():
    today = dt.datetime.now(TZ).date()
    pools = build_pools()
    questions = select_daily_questions(pools, today)
    telegram(
        "sendMessage",
        {
            "chat_id": CHANNEL,
            "text": (
                f"🌅 வணக்கம்! Vetrivel TNPSC – தினசரி Quiz\n"
                f"📅 {today.strftime('%d-%m-%Y')}\n"
                "இன்றைய 10 கேள்விகளுக்கும் பதிலளித்து உங்கள் தயாரிப்பைச் சோதியுங்கள்!\n"
                "தமிழ் 4 · பொது அறிவு 4 · கணிதம் 2"
            ),
        },
    )
    for number, (section, question) in enumerate(questions, start=1):
        post_quiz(section, question, number)
        time.sleep(1)
    print(f"Successfully posted 10 quiz polls for {today.isoformat()}.")


if __name__ == "__main__":
    main()
