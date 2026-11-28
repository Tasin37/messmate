import os, re

all_classes = set()
for root, dirs, files in os.walk(r'd:/NEXT.JS/messmate/src'):
    dirs[:] = [d for d in dirs if d not in ['node_modules', '.next']]
    for f in files:
        if f.endswith('.js'):
            path = os.path.join(root, f)
            txt = open(path, encoding='utf-8', errors='ignore').read()
            for m in re.finditer(r'className[=\{][`"\']([^`"\']+)[`"\']', txt):
                for cls in m.group(1).split():
                    all_classes.add(cls.strip())
            # also grab template literal segments
            for m in re.finditer(r'`([^`]+)`', txt):
                for cls in m.group(1).split():
                    cls = cls.strip().rstrip('$').strip()
                    if cls:
                        all_classes.add(cls)

relevant = sorted(set(
    c for c in all_classes
    if re.match(r'^(text|bg|border|ring|from|to|via|divide)-', c)
    and not c.startswith('${')
))
for c in relevant:
    print(c)
