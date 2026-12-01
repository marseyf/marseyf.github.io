"""Place a native skip link before navigation in the rendered portfolio pages."""
import json
import os
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
LINK = re.compile(r'<a\b[^>]*>\s*Skip to main content\s*</a>', re.IGNORECASE)


def with_skip_link(html, legacy_include):
    body = re.search(r'<body\b[^>]*>', html, re.IGNORECASE)
    if not body:
        raise ValueError('Missing body')

    content = html[body.end():].replace(legacy_include, '')
    content = LINK.sub('', content)
    heading = re.search(r'<h1\b[^>]*>', content, re.IGNORECASE)
    if not heading:
        raise ValueError('Missing page heading')
    tag = heading.group()
    existing_id = re.search(r'\bid="([^"]+)"', tag)
    target = existing_id.group(1) if existing_id else 'article-title'
    if not existing_id:
        tag = tag[:-1] + f' id="{target}">'
    tag = re.sub(r'\s+tabindex="[^"]*"', '', tag)[:-1] + ' tabindex="-1">'
    content = content[:heading.start()] + tag + content[heading.end():]
    link = f'<a id="quarto-skip-link" class="skip-link" href="#{target}">Skip to main content</a>'
    return html[:body.end()] + link + content


def main():
    site = ROOT / os.environ.get('QUARTO_PROJECT_OUTPUT_DIR', '_site')
    papers = json.loads((ROOT / '_data/publications.json').read_text())
    pages = [site / 'index.html', *site.glob('posts/*/index.html')]
    pages.extend(site / p['project_url'] / 'index.html' for p in papers if p.get('project_url'))
    legacy_include = (ROOT / 'includes/skip-link.html').read_text().strip()
    for page in pages:
        if page.is_file():
            original = page.read_text()
            updated = with_skip_link(original, legacy_include)
            if updated != original:
                page.write_text(updated)


if __name__ == '__main__':
    main()
