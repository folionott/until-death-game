import os, json, re, urllib.request, urllib.error

API_KEY = os.environ.get("LLM_API_KEY", "").strip()
API_URL = os.environ.get("LLM_API_URL", "").strip() or "https://openrouter.ai/api/v1/chat/completions"
MODEL = os.environ.get("LLM_MODEL", "").strip() or "deepseek/deepseek-chat"

def read_file(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def write_file(path, content):
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

def main():
    if not API_KEY:
        raise RuntimeError("Секрет LLM_API_KEY пустой или не найден в Settings -> Secrets!")

    gdd = read_file("GDD.md")
    tasks = read_file("TASKS.md")
    story = read_file("story.json")

    match = re.search(r"- [ ] (.+)", tasks)
    if not match:
        print("Все задачи из TASKS.md уже выполнены!")
        return

    current_task = match.group(1)
    print(f"Модель: {MODEL} | URL: {API_URL}")
    print(f"Выполняю задачу: {current_task}")

    prompt = f"""Ты автономный разработчик инди-игры «Пока смерть не разлучит нас».
Вот правила мира (GDD):
{gdd}

Текущая задача:
{current_task}

Текущий story.json:
{story}

Обнови story.json, добавив контент строго по задаче и GDD. Верни ТОЛЬКО валидный JSON без markdown-обёрток и пояснений."""

    payload = json.dumps({
        "model": MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7
    }).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {API_KEY}",
        "User-Agent": "Mozilla/5.0 (compatible; GameDevBot/1.0)",
        "HTTP-Referer": "https://github.com/folienott/until-death-game",
        "X-Title": "Until Death Do Us Part Game"
    }

    req = urllib.request.Request(API_URL, data=payload, headers=headers)

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"Ошибка API {e.code}: {err_body}")

    new_story_raw = data["choices"][0]["message"]["content"].strip()
    if new_story_raw.startswith("```"):
        new_story_raw = re.sub(r"^```(?:json)?|```$", "", new_story_raw, flags=re.MULTILINE).strip()

    parsed = json.loads(new_story_raw)
    write_file("story.json", json.dumps(parsed, ensure_ascii=False, indent=2))

    updated_tasks = tasks.replace(f"- [ ] {current_task}", f"- [x] {current_task}", 1)
    write_file("TASKS.md", updated_tasks)
    print("Задача успешно выполнена и сохранена!")

if __name__ == "__main__":
    main()
