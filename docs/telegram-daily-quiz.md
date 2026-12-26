# Telegram Daily Quiz Setup

This workflow posts 10 Telegram native Quiz polls to `@vetriveltnpscchannel` every day at 07:00 Asia/Kolkata.

## One-time setup

1. In the GitHub repository, open **Settings → Secrets and variables → Actions**.
2. Create a repository secret named `TELEGRAM_BOT_TOKEN` and paste the token from BotFather. Never commit the token or paste it into source files.
3. Confirm the existing Vetrivel TNPSC Bot is an administrator of `@vetriveltnpscchannel` and has **Post Messages** permission.
4. Merge this pull request into `main`.
5. Open **Actions → Vetrivel TNPSC Daily Telegram Quiz → Run workflow** to send a one-time test. This posts to the live channel, so run it only when ready.

## Quiz content

The script uses the ten existing 200-question mock-test JSON files. It selects 4 Tamil, 4 General Knowledge, and 2 Aptitude questions per day. It validates the question shape and correct-answer index, rotates through each section's pool to avoid repeats until the pool cycles, and shuffles answer options while preserving the correct answer.

Telegram native Quiz polls show the correct option and the Tamil explanation after a member votes. Each poll is a separate channel post.

## Schedule

GitHub Actions cron uses UTC. `30 1 * * *` corresponds to 07:00 India Standard Time. GitHub may start scheduled workflows a few minutes late during load; cron is not a guaranteed exact-second scheduler.
