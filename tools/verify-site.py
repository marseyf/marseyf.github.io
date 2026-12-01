#!/usr/bin/env python3
"""Verify rendered routes, assets, anchors, and key publication/profile content."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import re
import gzip
import struct
import hashlib
import math

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / '_site'
errors = []


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids = set()
        self.links = []
        self.first_anchor = None
        self.skip_targets = []
        self.focusable_title = None
        self.needs_title_skip = False
        self.h1 = 0
        self.sections = []
        self.profile_h1 = 0
        self.project_hero_h1 = 0
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.add(attrs['id'])
        if tag == 'body':
            classes = set(attrs.get('class', '').split())
            self.needs_title_skip = bool(classes & {'slate-homepage', 'research-project-page', 'research-note'})
        if tag == 'a' and 'href' in attrs:
            if self.first_anchor is None:
                self.first_anchor = attrs['href']
            if ('skip-link' in attrs.get('class', '').split() or
                    attrs.get('id') == 'quarto-skip-link'):
                self.skip_targets.append(attrs['href'])
        if tag == 'h1' and attrs.get('tabindex') == '-1':
            self.focusable_title = attrs.get('id')
        if tag == 'section':
            self.sections.append(attrs.get('class', '').split())
        self.h1 += tag == 'h1'
        if tag == 'h1' and any('profile-band' in classes for classes in self.sections):
            self.profile_h1 += 1
        if tag == 'h1' and any('v-landing' in classes for classes in self.sections):
            self.project_hero_h1 += 1
        if tag == 'img' and 'alt' not in attrs:
            errors.append(f'{self.path}: image without alt text')
        for key in ('href', 'src', 'poster', 'data-manifest'):
            if key in attrs:
                self.links.append(attrs[key])
        if tag == 'a' and attrs.get('href') == '' and 'quarto-color-scheme-toggle' not in attrs.get('class', '').split():
            errors.append(f'{self.path}: empty link')

    def handle_endtag(self, tag):
        if tag == 'section' and self.sections:
            self.sections.pop()


pages = {p.resolve(): Page(p) for p in SITE.rglob('*.html')}
assert pages, 'Render the website first'
for path, page in pages.items():
    if page.needs_title_skip and (not page.focusable_title or page.skip_targets != [page.first_anchor]
                                  or page.first_anchor != f'#{page.focusable_title}'):
        errors.append(f'{path.relative_to(SITE)}: the first link must skip to the focusable title')
    for link in page.links:
        parsed = urlsplit(link)
        if parsed.scheme or parsed.netloc:
            continue
        target = ((SITE / parsed.path.lstrip('/')) if parsed.path.startswith('/') else path.parent / unquote(parsed.path)).resolve() if parsed.path else path
        if target.is_dir():
            target /= 'index.html'
        if not target.exists():
            errors.append(f'{path.relative_to(SITE)}: missing local target {link}')
        elif parsed.fragment and target in pages and unquote(parsed.fragment) not in pages[target].ids:
            errors.append(f'{path.relative_to(SITE)}: missing anchor {link}')

home_page = pages[(SITE / 'index.html').resolve()]
if home_page.h1 != 1 or home_page.profile_h1 != 1:
    errors.append('Homepage must have one H1 in its profile panel')

legacy_routes = {f'{name}.html' for name in ('about', 'news', 'publications', 'research', 'outreach', 'blog')}
search_entries = json.loads((SITE / 'search.json').read_text())
search_paths = {urlsplit(entry['href']).path.lstrip('/') for entry in search_entries}
for route in sorted(legacy_routes):
    if (SITE / route).exists() or route in search_paths:
        errors.append(f'Retired page present in output or search: {route}')
if (SITE / 'blog.xml').exists():
    errors.append('Retired blog listing feed present in output')

for project in ['voldit', 'cardiodit']:
    project_page = (SITE / f'projects/{project}/index.html').resolve()
    if project_page in pages and pages[project_page].project_hero_h1 != 1:
        errors.append(f'{project}: title must stay inside its landing section, not the generated Quarto header')

# CSS imports and fonts are not ordinary HTML links.
for css_path in [SITE / 'assets/homepage.css', SITE / 'assets/project-pages.css',
                 SITE / 'projects/voldit/project.css', SITE / 'projects/cardiodit/project.css']:
    if not css_path.is_file():
        errors.append(f'Missing project stylesheet: {css_path}')
        continue
    for url in re.findall(r'url\([\'\"]?([^\'\")]+)', css_path.read_text()):
        parsed = urlsplit(url)
        if not parsed.scheme and not (css_path.parent / parsed.path).resolve().is_file():
            errors.append(f'{css_path.name}: missing CSS resource {url}')

home = (SITE / 'index.html').read_text()
data = json.loads((ROOT / '_data/publications.json').read_text())
site_data = json.loads((ROOT / '_data/site.json').read_text())
profile = site_data['profile']
for note in site_data['homepage']['notes']:
    note_dir = SITE / note['url']
    note_page = (note_dir / 'index.html').resolve()
    if note_page not in pages or pages[note_page].h1 != 1:
        errors.append(f'Missing research note or invalid H1: {note["title"]}')
    if not (note_dir / note['thumbnail']).is_file():
        errors.append(f'Missing research-note preview image: {note["title"]}')

if profile['portrait'] not in pages[(SITE / 'index.html').resolve()].links:
    errors.append('Homepage must use the configured original portrait')
for project in ['voldit', 'cardiodit']:
    project_html = (SITE / f'projects/{project}/index.html').read_text()
    if 'assets/homepage.' in project_html or 'slate-homepage' in project_html:
        errors.append(f'{project}: homepage styles or scripts leaked into project page')
for paper in data:
    if paper['id'] not in home_page.ids:
        errors.append(f'Missing publication: {paper["id"]}')
    if paper.get('project_url'):
        project_page = (SITE / paper['project_url'] / 'index.html').resolve()
        if project_page not in pages or pages[project_page].h1 != 1:
            errors.append(f'Missing project page or invalid H1: {paper["id"]}')
        elif pages[project_page].project_hero_h1 != 1 or paper['project_url'] not in home_page.links:
            errors.append(f'Missing landing title or homepage project link: {paper["id"]}')
        if (ROOT / paper['project_url'] / '_overview.html').is_file() and project_page in pages:
            required = {'overview', 'explore', 'method', 'results', 'resources', 'citation'}
            if required - pages[project_page].ids:
                errors.append(f'Missing research section on {paper["id"]}')
            citation = project_page.parent / 'citation.bib'
            doi = paper['paper_url'].removeprefix('https://doi.org/')
            if not citation.is_file() or doi not in citation.read_text():
                errors.append(f'Missing or mismatched citation for {paper["id"]}')
    if home.count(f'id="{paper["id"]}"') != 1:
        errors.append(f'Homepage must include publication exactly once: {paper["id"]}')
for key in ['linkedin', 'github', 'lab_github']:
    if profile.get(key) and profile[key] not in home:
        errors.append(f'Missing homepage profile link: {key}')
for label in ['LinkedIn', 'Cardio-AI lab on GitHub', 'Personal GitHub']:
    if f'aria-label="{label}"' not in home:
        errors.append(f'Missing accessible profile icon label: {label}')
if '{{<' in home or '```' in home:
    errors.append('Unrendered shortcode or code fence on homepage')
if re.search(r'class="(?:portfolio-home|home-columns)[^"]*page-columns', home):
    errors.append('Quarto margin layout overrides the homepage grid')
if any(path.startswith('posts/first-article/') for path in search_paths):
    errors.append('Draft included in search')
if (SITE / 'posts/first-article/index.html').exists():
    errors.append('Draft page published')
if site_data['talks']:
    talk_date = max(talk['date'] for talk in site_data['talks'])
    if f'datetime="{talk_date}"' not in home:
        errors.append('Missing latest talk date on the homepage')
if any(p.name.startswith('_data') for p in SITE.iterdir()):
    errors.append('Source content data copied to public output')

# Lazy imports and manifest-selected volumes are not ordinary HTML asset links.
for project in ['voldit', 'cardiodit']:
    viewer = SITE / f'projects/{project}/viewer.js'
    if not viewer.exists():
        errors.append(f'Missing {project} viewer')
        continue
    for module in re.findall(r"import\(['\"]([^'\"]+)['\"]\)", viewer.read_text()):
        if not (viewer.parent / module).resolve().is_file():
            errors.append(f'Missing lazy viewer module: {module}')
    manifest_path = viewer.parent / 'assets/volumes.json'
    if not manifest_path.exists():
        errors.append('Missing interactive-volume manifest')
    else:
        for volume in json.loads(manifest_path.read_text())['volumes']:
            path = manifest_path.parent / volume['url']
            if not path.is_file():
                errors.append(f'Missing interactive volume: {path.name}')
                continue
            if path.stat().st_size != volume['sizeBytes']:
                errors.append(f'Volume download size differs from manifest: {path.name}')
            with gzip.open(path, 'rb') as stream:
                contents = stream.read()
            header = contents[:352]
            if len(header) != 352 or struct.unpack_from('<i', header)[0] != 348:
                errors.append(f'Invalid NIfTI header: {path.name}')
                continue
            if list(struct.unpack_from('<3h', header, 42)) != volume['dimensions']:
                errors.append(f'Volume dimensions differ from manifest: {path.name}')
            expected_datatype = 2 if project == 'cardiodit' else 4
            if struct.unpack_from('<h', header, 70)[0] != expected_datatype or header[348:352] != b'\0\0\0\0':
                errors.append(f'Unexpected volume datatype or metadata extensions: {path.name}')
            frames = volume.get('frames', 1)
            if struct.unpack_from('<h', header, 48)[0] != frames:
                errors.append(f'Frame count differs from manifest: {path.name}')
            bytes_per_voxel = 1 if expected_datatype == 2 else 2
            offset = int(struct.unpack_from('<f', header, 108)[0])
            if len(contents) != offset + math.prod(volume['dimensions']) * frames * bytes_per_voxel:
                errors.append(f'Incomplete volume payload: {path.name}')
        if project == 'cardiodit':
            provenance = json.loads((manifest_path.parent / 'volume-provenance.json').read_text())
            for record in provenance:
                path = manifest_path.parent / record['export']
                if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() != record['export_sha256']:
                    errors.append(f'4D export differs from verified provenance: {path.name}')

# Validate essential color pairs in both CSS palettes (not a browser layout test).
css = (ROOT / 'styles.css').read_text()
palettes = [block for block in re.findall(r'\{([^{}]+)\}', css) if '--site-canvas:' in block]
def luminance(color):
    rgb = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    return sum(x*y for x, y in zip(linear, [.2126, .7152, .0722]))
for block in palettes:
    tokens = dict(re.findall(r'(--[\w-]+):\s*(#[0-9a-fA-F]{6})', block))
    for foreground in ['--site-ink', '--site-muted', '--site-cyan']:
        for background in ['--site-canvas', '--site-surface']:
            a, b = sorted([luminance(tokens[foreground]), luminance(tokens[background])])
            if (b+.05)/(a+.05) < 4.5:
                errors.append(f'Contrast below 4.5:1: {foreground} / {background}')
if len(palettes) != 2:
    errors.append('Expected light and dark palettes')

home_css = (ROOT / 'assets/homepage.css').read_text()
color_blocks = [block for block in re.findall(r'\{([^{}]+)\}', home_css) if '--h-canvas:' in block]
if len(color_blocks) != 2:
    errors.append('Expected shared light and dark research note palettes')
for block in color_blocks:
    colors = dict(re.findall(r'(--h-[\w-]+):\s*(#[0-9a-fA-F]{6})', block))
    pairs = [(fg, bg) for fg in ('--h-heading', '--h-body', '--h-secondary', '--h-accent')
             for bg in ('--h-canvas', '--h-panel', '--h-nav')]
    if '--h-wine' in colors:
        pairs.extend([('--h-ivory', '--h-wine'), ('--h-rose', '--h-wine'),
                      ('--h-ivory', '--h-deep-wine'), ('--h-rose', '--h-deep-wine')])
    for fg, bg in pairs:
        a, b = sorted([luminance(colors[fg]), luminance(colors[bg])])
        if (b+.05)/(a+.05) < 4.5:
            errors.append(f'Homepage or research note contrast below 4.5:1: {fg} / {bg}')

if errors:
    raise SystemExit('Site checks failed:\n- ' + '\n- '.join(errors))
print(f'Passed: {len(pages)} HTML pages, local links/assets/anchors, {len(data)} publications, original homepage portrait, project style isolation, 3D/4D volume integrity, profile icons, draft exclusion, and text contrast.')
