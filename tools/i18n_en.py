# -*- coding: utf-8 -*-
"""
Build-time English translation for the generated demo pages (scheduler, Q&A knowledge base).

How it works
1. Comments that contain Chinese are removed (HTML, CSS and JS comments) — they are not shown on screen.
2. `overrides` (exact text -> new text, each must appear exactly once) handle spots that need context.
3. Every remaining run of text that contains Chinese ("segment": no quotes, backticks, < > or newlines
   inside) is looked up in a JSON table: tools/i18n/<name>.en.json  { "中文片段": "English", ... }.
4. The build fails if any Chinese is left, so a change in the Chinese source never slips through untranslated.

To refresh a table after the Chinese page changes:
  python tools/i18n_en.py extract docs/scheduler/index.html tools/i18n/scheduler.en.json
(adds new segments with an empty value and lists them; fill them in, then run tools/build_demo.py)
"""
import json
import pathlib
import re
import sys

CJK = re.compile(r'[　-鿿豈-﫿＀-￯]')
SEG = re.compile(r'[^<>"\'`\n]*[　-鿿豈-﫿＀-￯][^<>"\'`\n]*')

_REGEX_PREV = set('(,=:[!&|?{};+-*%<>~^')
_REGEX_KW = {'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof'}


def _strip_js(src):
    """Remove JS comments that contain Chinese. Strings, template literals and regex literals are kept as-is."""
    out = []
    i, n = 0, len(src)
    stack = []  # template-literal brace depth stack
    depth = 0
    last_sig = ''  # last significant (non-space, non-comment) code text, for regex detection

    def prev_word():
        m = re.search(r'([A-Za-z_$][\w$]*)\s*$', last_sig)
        return m.group(1) if m else ''

    while i < n:
        c = src[i]
        nx = src[i + 1] if i + 1 < n else ''
        if c == '/' and nx == '/':
            j = src.find('\n', i)
            j = n if j < 0 else j
            com = src[i:j]
            if CJK.search(com):
                # drop trailing spaces before the comment
                while out and out[-1] in (' ', '\t'):
                    out.pop()
            else:
                out.append(com)
            i = j
            continue
        if c == '/' and nx == '*':
            j = src.find('*/', i + 2)
            j = n if j < 0 else j + 2
            com = src[i:j]
            if CJK.search(com):
                while out and out[-1] in (' ', '\t'):
                    out.pop()
            else:
                out.append(com)
            i = j
            continue
        if c in ('"', "'"):
            j = i + 1
            while j < n and src[j] != c:
                if src[j] == '\\':
                    j += 1
                elif src[j] == '\n':
                    break
                j += 1
            out.append(src[i:j + 1])
            last_sig = 'x'
            i = j + 1
            continue
        if c == '`' or (c == '}' and stack and depth == stack[-1]):
            if c == '}':
                stack.pop()
            j = i + 1
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == '`':
                    break
                if src[j] == '$' and j + 1 < n and src[j + 1] == '{':
                    break
                j += 1
            if j < n and src[j] == '`':
                out.append(src[i:j + 1])
                i = j + 1
                last_sig = 'x'
            else:  # ${
                out.append(src[i:j + 2])
                stack.append(depth)
                i = j + 2
                last_sig = '('
            continue
        if c == '/':
            p = last_sig.rstrip()[-1:] if last_sig.strip() else ''
            if p == '' or p in _REGEX_PREV or prev_word() in _REGEX_KW:
                j = i + 1
                in_cls = False
                while j < n:
                    ch = src[j]
                    if ch == '\\':
                        j += 2
                        continue
                    if ch == '[':
                        in_cls = True
                    elif ch == ']':
                        in_cls = False
                    elif ch == '/' and not in_cls:
                        break
                    elif ch == '\n':
                        break
                    j += 1
                j += 1
                while j < n and (src[j].isalpha()):
                    j += 1
                out.append(src[i:j])
                last_sig = 'x'
                i = j
                continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
        out.append(c)
        if not c.isspace():
            last_sig = (last_sig + c)[-40:]
        i += 1
    text = ''.join(out)
    # lines that only held a removed comment
    return re.sub(r'\n[ \t]*(?=\n)', '', text)


def strip_cjk_comments(html):
    html = re.sub(r'[ \t]*<!--(?:(?!-->).)*?[㐀-鿿](?:(?!-->).)*?-->[ \t]*\n?', '', html, flags=re.S)

    def css(m):
        body = re.sub(r'[ \t]*/\*(?:(?!\*/).)*?[㐀-鿿](?:(?!\*/).)*?\*/', '', m.group(2), flags=re.S)
        return m.group(1) + body + m.group(3)
    html = re.sub(r'(<style[^>]*>)(.*?)(</style>)', css, html, flags=re.S)

    def js(m):
        return m.group(1) + _strip_js(m.group(2)) + m.group(3)
    html = re.sub(r'(<script(?![^>]*\bsrc=)[^>]*>)(.*?)(</script>)', js, html, flags=re.S)
    return html


def load_table(path):
    return json.loads(pathlib.Path(path).read_text(encoding='utf-8'))


def apply(html, table, overrides=(), label='', keep=('繁體中文',)):
    t = strip_cjk_comments(html)
    for old, new in overrides:
        k = t.count(old)
        if k != 1:
            sys.exit(f'[{label}] override must match exactly once (found {k}): {old[:70]}')
        t = t.replace(old, new)
    missing = []

    def rep(m):
        s = m.group(0)
        if s in keep:
            return s
        v = table.get(s)
        if not v:
            missing.append(s)
            return s
        return v
    t = SEG.sub(rep, t)
    if missing:
        uniq = sorted(set(missing))
        sys.exit(f'[{label}] {len(uniq)} untranslated segment(s), e.g. ' + ' | '.join(uniq[:8]))
    left = [s for s in SEG.findall(t) if s not in keep]
    if left:
        sys.exit(f'[{label}] Chinese left after translation: ' + ' | '.join(left[:8]))
    return t


def extract(html_path, table_path, overrides=()):
    t = strip_cjk_comments(pathlib.Path(html_path).read_text(encoding='utf-8'))
    for old, new in overrides:
        t = t.replace(old, new)
    p = pathlib.Path(table_path)
    table = json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
    new = []
    for s in SEG.findall(t):
        if s not in table:
            table[s] = ''
            new.append(s)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(table, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(table)} segments, {len(new)} new')
    return t


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == 'extract':
        extract(sys.argv[2], sys.argv[3])
    else:
        print(__doc__)
