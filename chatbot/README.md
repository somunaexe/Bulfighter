# Bulfighter chatbot ("Ezem")

A chatbot for the Bulfighter website. It answers questions about the channel, and helps people who are applying to be
on a video or who have an upcoming shoot and a non-urgent question, or can't reach the producer or director. It answers
only from one Markdown file, `data/faq.md`. It is a separately deployable Python service (the site is static and can't
run it). It is the same engine as the portfolio chatbot (FastAPI, LangChain, ChromaDB, Redis), pointed at a FAQ instead of a CV.

```
POST /chat  {"chat_id": "...", "question": "..."}  ->  {"answer": "...", "sources": ["..."], "error": null}
```

Every response, including every failure, has that same three-field shape.

## What it will and won't do

- It repeats what the FAQ says, with the entry it used shown as a source. It never guesses a time, place, price or rule.
- When the FAQ doesn't have the answer it says so and points to `bulfighter.exe@gmail.com` for anything non-urgent.
- For anything urgent or happening today (running late, can't attend) it tells the person to contact the producer or
  director directly, and never makes up a contact.
- It cannot see schedules, change or confirm a call time, or pass a message on. The prompt and the widget say so.
- It is an AI and says so. Visitors might be minors: it asks for no personal details and the analytics log is off.

## The FAQ document (`data/faq.md`)

This file is the chatbot's whole knowledge. Edit it, then re-index. `# Section` headings group the `## Entry` headings;
each entry is one retrievable chunk, so write it to make sense alone ("the shoot", not "it").

- An entry that still has a `TODO:` line is **left out of the index**, so the chatbot says "I don't have that
  information" rather than repeating a placeholder. Fill in or delete the TODO entries to make them live.
- `python src/indexing.py` lists which entries are ready and which wait on a TODO. Add `--strict` to fail while any TODO remains.
- Don't put private people's phone numbers or home addresses in this file: anyone can ask the chatbot about it.
- After editing, rebuild the index (`python src/indexing.py --index`) and run `python src/evaluate.py`. The cases in
  `eval/golden.json` are the questions that must keep working. A case fails while the entry it needs is still a TODO,
  which makes the list a checklist for finishing the FAQ.

## Run it

```bash
cd chatbot
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt

python src/indexing.py --index        # chunk the FAQ, embed it, store it in chroma_db/ (rebuilds from scratch)
redis-server &                        # conversation memory
ollama pull llama3.1:8b               # or use Ollama cloud / OpenAI, see "Choosing an LLM" below
uvicorn api:app --app-dir src --port 8000
```

```bash
curl -s localhost:8000/chat -H 'Content-Type: application/json' \
  -d '{"chat_id":"my-visitor-id-0123456789","question":"How do I apply to be on a video?"}'
```

`chat_id` must be 16-64 characters (letters, digits, `_`, `-`). The website generates one per visitor with
`crypto.randomUUID()`. There is no login, so the id is what keeps conversations apart.

## Choosing an LLM

| Where the model runs | Settings | Disk | Needs |
|---|---|---|---|
| **Ollama cloud** (open models on Ollama's servers) | `LLM_PROVIDER=ollama` `OLLAMA_BASE_URL=https://ollama.com` `OLLAMA_API_KEY=...` `OLLAMA_MODEL=<name>` | none | an Ollama account + API key, and a paid plan or usage credits |
| Local Ollama | `LLM_PROVIDER=ollama` `OLLAMA_MODEL=llama3.1:8b` | ~5 GB | RAM; slow without a GPU |
| OpenAI | `LLM_PROVIDER=openai` `OPENAI_API_KEY=...` | none | an OpenAI key |

For Ollama cloud, create a key at https://ollama.com/settings/keys (no Ollama install needed), then list the model names
the direct API accepts: `curl https://ollama.com/api/tags` (these differ from the `:cloud` names the CLI uses).
Check your credits with `curl https://ollama.com/api/balance -H "Authorization: Bearer $OLLAMA_API_KEY"`.
Keep the key in your environment or a git-ignored `.env`, never in the code or the website.

## Setting up OpenAI

1. Create an API key at https://platform.openai.com/api-keys. API billing is separate from a ChatGPT subscription, so the
   account needs prepaid credit or a billing method. Set a monthly budget or usage limit in the account's billing settings
   before using the key anywhere public.
2. Use one key for your computer and a different one for Railway, so you can revoke either without touching the other.
3. In PowerShell, set the key without leaving it in your command history (`Read-Host` asks for it):
   `$env:OPENAI_API_KEY = Read-Host "Paste your OpenAI key"`, then `$env:LLM_PROVIDER = "openai"`.
4. See which models the key can use, and pick a small, inexpensive chat model:
   `(Invoke-RestMethod https://api.openai.com/v1/models -Headers @{Authorization="Bearer $env:OPENAI_API_KEY"}).data.id | Sort-Object`
   then `$env:OPENAI_MODEL = "<a name from that list>"`.
5. Check it: `python chatbot\src\check_setup.py`, then `python chatbot\src\chat.py --repl`.

Each chat turn sends roughly 2,000 tokens in and a few hundred out (a follow-up makes a second, smaller call), which you can
multiply by the model's per-token price on OpenAI's pricing page.

## Trying it without Redis

`python chatbot/src/chat.py --repl` opens an interactive chat that remembers the conversation inside that one window, so you
can test follow-up questions ("What technologies did you use there?") without installing Redis. It uses Redis automatically
if it is running. The real service always uses Redis.

## If something doesn't work

Run `python chatbot/src/check_setup.py` from the repo root. It checks each piece in order (libraries, FAQ chunks, vector
database, retrieval, Redis, the language model) and prints what to fix. `chat.py` also prints which model it is using, and
a plain error (not a stack trace) if the model can't be reached or returns nothing.

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `LLM_PROVIDER` | `ollama` | `ollama` or `openai` |
| `OLLAMA_MODEL` / `OLLAMA_BASE_URL` | `llama3.1:8b` / `http://localhost:11434` | |
| `OLLAMA_API_KEY` | - | only for Ollama cloud; sent as a bearer token |
| `OPENAI_MODEL` / `OPENAI_API_KEY` | `gpt-4o-mini` / - | model names change: list what your key can use (see "Setting up OpenAI") |
| `OPENAI_TEMPERATURE` | `0` | `none` leaves it out, for models that reject a custom temperature |
| `LLM_TIMEOUT_SECONDS` | `300` for Ollama on this computer, else `30` | give up on a stuck model (a local model on a CPU can take minutes per answer; a follow-up makes two calls) |
| `ANALYTICS_ENABLED` | off (keep it off, see "Analytics") | `true` keeps a 30-day log of each question (text with emails/phone numbers masked, which FAQ chunks were retrieved and cited, timing; never answers, chat ids or IPs). See "Analytics" below |
| `ANALYTICS_RETENTION_DAYS` | `30` | how long a logged question is kept |
| `LLM_MAX_TOKENS` | `400` | longest reply the model may write (~300 words). Stops a visitor asking for an essay on your OpenAI credit; a reply that hits it is cut off mid-sentence |
| `REDIS_URL` | `redis://localhost:6379/0` | |
| `ALLOWED_ORIGINS` | `https://bulfighter.com,https://www.bulfighter.com,http://localhost:5173` | sites allowed to call it from a browser |
| `RATE_LIMIT_PER_MINUTE` | `20` | per client IP |
| `MAX_QUESTION_CHARS` | `200` | |
| `TRUST_X_REAL_IP` | off | set `true` behind Railway so the rate limit uses each visitor's real IP (see below) |
| `RETRIEVAL_CONCURRENCY` | `2` | how many embedding lookups may run at once (bounds memory) |
## Analytics

The portfolio version can log questions to improve its answers. That code is included here but **off by default**, and
should stay off unless the privacy policy is updated first: people with a shoot may type names, dates and personal
circumstances into the chat. Turning it on (`ANALYTICS_ENABLED=true`) would store masked question text for 30 days, and
the site's Privacy Policy and the widget notice would need to say so. `python src/report.py` summarises what was logged.

## Things to know

- **Changing the FAQ means redeploying.** The image builds the vector index at build time (see the Dockerfile), so
  push the change and let Railway rebuild.
- **Behind a proxy or host:** start uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy IP>`, otherwise every
  visitor looks like the proxy's address and shares one rate-limit bucket.
- **CORS only constrains browsers.** curl and scripts are not blocked by it; the rate limit and input limits are
  what protect the LLM bill. If you use OpenAI, also set a monthly spend cap in your OpenAI account.
- **Conversations** live in Redis for 24 hours after the last message (last 10 turns).

## Deploying to Railway

1. **Create the project:** *New Project -> Deploy from GitHub repo -> bulfighter*, from `main` once this is merged.
2. **Service Settings -> Root Directory:** `/chatbot`. Railway then finds `chatbot/Dockerfile` by itself.
3. **Add Redis:** *+ New -> Database -> Redis* in the same project.
4. **Service Variables** (on the chatbot service, not Redis):

   | Variable | Value |
   |---|---|
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` (the part before the dot is the Redis service's name) |
   | `LLM_PROVIDER` | `openai` |
   | `OPENAI_MODEL` | e.g. `gpt-4.1-mini` |
   | `OPENAI_API_KEY` | your key (set a monthly spend cap on the OpenAI account first) |
   | `ALLOWED_ORIGINS` | `https://bulfighter.com,https://www.bulfighter.com` |
   | `TRUST_X_REAL_IP` | `true` |
5. **Settings -> Networking -> Generate Domain**, and **Settings -> Healthcheck Path:** `/health`.
6. **Check it:** open `https://<your-domain>/health` (should show `{"status":"ok"}`), then ask a question with curl as above.
7. **Point the website at it:** in the GitHub repo, *Settings -> Secrets and variables -> Actions -> Variables*, add
   `VITE_CHATBOT_URL` = `https://<your-domain>`, then push to `main` so the site rebuilds with the chat icon.

Why `TRUST_X_REAL_IP=true`: Railway's proxy passes the visitor's real address in the `X-Real-IP` header; without it every
visitor appears to come from Railway's proxy and they would all share one rate-limit allowance. Do not turn it on for a server
that can be reached directly, because then anyone could send a fake `X-Real-IP` to dodge the limit.

## The chat widget on the website

`src/components/ChatWidget.jsx` is a chat icon fixed to the bottom-right of the home page. Three seconds after the page
loads a bubble ("Ask me about Bulfighter.") pulses for a few seconds. Clicking opens a small panel that doesn't block the page.

- **Development:** `npm run dev` points it at `http://localhost:8000` automatically; start the service first.
- **Production:** set `VITE_CHATBOT_URL` when building (the deploy workflow passes the repo variable). With no URL, the
  icon is not shown, so the site never ships a chatbot that can't answer.
- The conversation and a random `chat_id` are kept in `sessionStorage`, so a reload keeps the chat and closing the tab ends it.

## Tests

```bash
pytest          # needs no LLM; uses a real redis-server if installed, else fakeredis. Tests use tests/fixtures/faq_sample.md, never the real FAQ
python src/probe.py "Can I bring a friend?"   # see which entries retrieval returns
python src/check_setup.py                    # step-by-step setup check
```
