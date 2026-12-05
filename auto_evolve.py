import os, json, re, urllib.request

API_KEY = os.environ.get("LLM_API_KEY")
API_URL = os.environ.get("LLM_API_URL", "https://api.openai.com/v1/chat/completions")
MODEL = os.environ.get("LLM_MODEL", "gpt-4o")

def read_file(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def write_file(path, content):
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

def main():
    if not API_KEY:
        print("LLM_API_KEY не задан. Пропуск шага.")
        return

    gdd = read_file("GDD.md")
    tasks = read_file("TASKS.md")
    story = read_file("story.json")

    match = re.search(r"- \[ \] (.+)", tasks)
    if not match:
        print("Все задачи из TASKS.md выполнены!")
        return

    current_task = match.group(1)
    print(f"Выполняю задачу: {current_task}")

    prompt = f"""Ты автономный разработчик инди-игры «Пока смерть не разлучит нас».
Вот правила мира (GDD):
{gdd}

Текущая задача:
{current_task}

Текущий story.json:
{story}

Обнови story.json, добавив контент строго по задаче и GDD. Верни ТОЛЬКО валидный JSON без markdown-обёрток."""

    payload = json.dumps({
        "model": MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7
    }).encode("utf-8")

    req = urllib.request.Request(API_URL, data=payload, headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {API_KEY}"
    })

    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        new_story_raw = data["choices"][0]["message"]["content"].strip()
        if new_story_raw.startswith("```"):
            new_story_raw = re.sub(r"^```(?:json)?|```$", "", new_story_raw, flags=re.MULTILINE).strip()
        # Проверяем, что JSON валидный перед сохранением
        parsed = json.loads(new_story_raw)
        write_file("story.json", json.dumps(parsed, ensure_ascii=False, indent=2))

    # Отмечаем задачу выполненной в TASKS.md
    updated_tasks = tasks.replace(f"- [ ] {current_task}", f"- [x] {current_task}", 1)
    write_file("TASKS.md", updated_tasks)
    print("Задача успешно выполнена и сохранена!")

if __name__ == "__main__":
    main()
