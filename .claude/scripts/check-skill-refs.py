#!/usr/bin/env python3
"""Confere se toda skill citada pelo pipeline existe e se os blocos de stack estão fechados.

Uso:
  python3 .claude/scripts/check-skill-refs.py <raiz do repositório>
  python3 .claude/scripts/check-skill-refs.py <raiz> --skills-dir <pasta> --lock <skills-lock.json>

No repositório alvo, as skills ficam em <raiz>/.claude/skills. No ai-tooling, a versão genérica guarda as
skills próprias em generic/skills e as de terceiros no generic/skills-lock.json: passe os dois.
"""

import json
import re
import sys
from pathlib import Path

PIPELINE_SKILLS = {
    "agent-browser", "animation-vocabulary", "anti-ui-slop", "brainstorming", "caveman",
    "design-taste-frontend", "emil-design-eng", "founder-brand", "frontend-design", "hallmark",
    "humanizer", "i18n-sync", "impeccable", "improve-animations", "new-api-route", "new-crud",
    "ponytail", "review-animations", "security-audit", "spec-audit", "ui-design", "ui-ux-pro-max",
    "vercel-react-best-practices", "web-design-guidelines", "write-tests",
}
CLAUDE_CODE_SKILLS = {"code-review", "security-review", "verify", "simplify", "init", "loop", "schedule"}

EXPLICIT = [
    re.compile(r"Skill\(([a-z0-9-]+)"),
    re.compile(r"[Ss]kills?\s+`([a-z0-9-]+)`"),
    re.compile(r"`([a-z0-9-]+)`\s*\(?(?:skill|Skill)"),
    re.compile(r"\.claude/skills/([a-z0-9-]+)"),
]
BACKTICK = re.compile(r"`/?([a-z0-9-]+)`")
BEGIN = re.compile(r"<!--\s*stack:begin\s+([a-z0-9-]+)\s*-->")
END = re.compile(r"<!--\s*stack:end\s+([a-z0-9-]+)\s*-->")


def scanned_files(root):
    for folder in (".claude/agents", ".claude/commands", ".claude/rules", "docs"):
        base = root / folder
        if base.is_dir():
            yield from sorted(base.rglob("*.md"))
    for extra in (".claude/cycle-policy.md", "CLAUDE.md"):
        if (root / extra).is_file():
            yield root / extra


def available_skills(skills_dir, lock):
    names = set(CLAUDE_CODE_SKILLS)
    if skills_dir.is_dir():
        names |= {path.parent.name for path in skills_dir.glob("*/SKILL.md")}
    if lock and lock.is_file():
        names |= set(json.loads(lock.read_text(encoding="utf-8"))["skills"])
    return names


def cited_skills(text):
    cited = set()
    for pattern in EXPLICIT:
        cited |= set(pattern.findall(text))
    cited |= {name for name in BACKTICK.findall(text) if name in PIPELINE_SKILLS}
    return cited - {"name"}


def marker_problems(text):
    problems, stack = [], []
    for line_number, line in enumerate(text.splitlines(), 1):
        for block in BEGIN.findall(line):
            if stack:
                problems.append(f"linha {line_number}: bloco {block} abre dentro de {stack[-1]}")
            stack.append(block)
        for block in END.findall(line):
            if not stack or stack[-1] != block:
                problems.append(f"linha {line_number}: stack:end {block} sem o stack:begin correspondente")
            else:
                stack.pop()
    problems += [f"bloco {block} sem stack:end" for block in stack]
    return problems


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    root = Path(args[0]).resolve()
    skills_dir = Path(args[args.index("--skills-dir") + 1]) if "--skills-dir" in args else root / ".claude/skills"
    lock = Path(args[args.index("--lock") + 1]) if "--lock" in args else None
    available = available_skills(skills_dir.resolve(), lock)

    errors, references = [], 0
    for path in scanned_files(root):
        text = path.read_text(encoding="utf-8")
        relative = path.relative_to(root)
        cited = cited_skills(text)
        references += len(cited)
        errors += [f"{relative}: cita a skill `{name}`, que não existe" for name in sorted(cited - available)]
        errors += [f"{relative}: {problem}" for problem in marker_problems(text)]

    for error in errors:
        print(error, file=sys.stderr)
    print(f"{references} referências a skills conferidas, {len(errors)} problema(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
