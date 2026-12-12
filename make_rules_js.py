"""Generate rules.js from rules.json.

rules.json is produced by rulebook. index.html cannot read a JSON file when it is
opened directly from disk, so this script copies the same data into rules.js as a
plain script that sets window.VERSION, window.RULES and window.PASSAGES. Run it
again whenever rules.json changes:

    python3 make_rules_js.py

The script checks the data first and writes nothing if a check fails.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "rules.json"
TARGET = HERE / "rules.js"

TOP_LEVEL_KEYS = {"version", "rules", "passages"}

RULE_FIELDS = {
    "citation", "article", "article_title", "section",
    "section_title", "number", "title", "text",
}

PASSAGE_FIELDS = {"article", "label", "after", "text"}

# Passages with this article come before Article I rather than inside an article.
PREAMBLE = "Preamble"


def check_rules(rules):
    """Return a list of problems found in the rules."""
    if not isinstance(rules, list):
        return ['"rules" must be a list.']
    problems = []
    seen = set()
    for index, rule in enumerate(rules):
        where = f"rule {index + 1}"
        if not isinstance(rule, dict):
            problems.append(f"{where} is not an object.")
            continue
        missing = RULE_FIELDS - rule.keys()
        if missing:
            problems.append(f"{where} is missing: {', '.join(sorted(missing))}.")
            continue
        citation = rule["citation"]
        where = f"rule {citation}"
        if not isinstance(citation, str) or not citation:
            problems.append(f"rule {index + 1} has no citation.")
        elif citation in seen:
            problems.append(f"{where} appears more than once.")
        seen.add(citation)
        if not isinstance(rule["text"], str) or not rule["text"].strip():
            problems.append(f"{where} has no text.")
        if not isinstance(rule["article"], str) or not rule["article_title"]:
            problems.append(f"{where} has no article or article title.")
    return problems


def check_passages(passages, rules):
    """Return a list of problems found in the passages.

    Each passage must belong to the Preamble or to an article that has rules, and
    a passage that follows a rule must name a rule in its own article.
    """
    if not isinstance(passages, list):
        return ['"passages" must be a list.']
    articles = {r.get("article") for r in rules if isinstance(r, dict)}
    article_of = {
        r.get("citation"): r.get("article") for r in rules if isinstance(r, dict)
    }
    problems = []
    for index, passage in enumerate(passages):
        where = f"passage {index + 1}"
        if not isinstance(passage, dict):
            problems.append(f"{where} is not an object.")
            continue
        missing = PASSAGE_FIELDS - passage.keys()
        if missing:
            problems.append(f"{where} is missing: {', '.join(sorted(missing))}.")
            continue
        article = passage["article"]
        where = f"{where} ({article}, {passage['label']})"
        if article != PREAMBLE and article not in articles:
            problems.append(f"{where} names an article that has no rules.")
        if not isinstance(passage["label"], str) or not passage["label"].strip():
            problems.append(f"{where} has no label.")
        if not isinstance(passage["text"], str) or not passage["text"].strip():
            problems.append(f"{where} has no text.")
        after = passage["after"]
        if after is not None:
            if article == PREAMBLE:
                problems.append(f"{where} is in the Preamble but follows rule {after}.")
            elif article_of.get(after) != article:
                problems.append(f"{where} follows {after}, which is not a rule in Article {article}.")
    return problems


def check(data):
    """Return a list of problems found in the data. An empty list means it is usable."""
    if isinstance(data, list):
        return [
            "rules.json is a plain list of rules, which is the old shape. "
            'It should be an object with "version", "rules" and "passages".'
        ]
    if not isinstance(data, dict):
        return ["rules.json must contain an object."]
    missing = TOP_LEVEL_KEYS - data.keys()
    if missing:
        return [f"rules.json is missing: {', '.join(sorted(missing))}."]
    problems = []
    version = data["version"]
    if not isinstance(version, str) or not version.strip():
        problems.append('"version" must be a non-empty string.')
    problems += check_rules(data["rules"])
    if isinstance(data["rules"], list):
        problems += check_passages(data["passages"], data["rules"])
    return problems


def main():
    try:
        data = json.loads(SOURCE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        sys.exit(f"Could not read {SOURCE.name}: {error}")

    problems = check(data)
    if problems:
        print(f"{SOURCE.name} has problems, so {TARGET.name} was not written:", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        print("Fix the data in rulebook, then run this script again.", file=sys.stderr)
        sys.exit(1)

    def js(value):
        return json.dumps(value, ensure_ascii=True, indent=1)

    TARGET.write_text(
        "// GENERATED FILE. Do not edit by hand.\n"
        f"// Made from {SOURCE.name} by make_rules_js.py. Run that script to update it.\n"
        f"window.VERSION = {js(data['version'])};\n"
        f"window.RULES = {js(data['rules'])};\n"
        f"window.PASSAGES = {js(data['passages'])};\n",
        encoding="utf-8",
    )
    print(
        f"Wrote {TARGET.name}: version {data['version']}, "
        f"{len(data['rules'])} rules, {len(data['passages'])} passages."
    )


if __name__ == "__main__":
    main()
