from html import escape

from homepage import icon, link


def render_paper(paper, project):
    slug = paper['id']
    title = paper['title']
    short = paper['short_title']
    subtitle = title.removeprefix(short + ': ')
    venue = paper['display_venue']
    is_abstract = paper['publication_type'] == 'Conference abstract'
    venue_year = paper.get('conference_year', paper['year'])
    if str(venue_year) not in venue:
        venue += f" {venue_year}"
    if is_abstract:
        venue += f" · Conference abstract, published {paper['year']}"
    paper_label = 'Abstract' if is_abstract else 'Paper'
    journal = paper['paper_url']
    code = paper.get('code_url')
    author_links = []
    for name in paper['authors']:
        name = name.rstrip('.')
        if name in ('Marvin Seyfarth', 'M Seyfarth'):
            author_links.append(f'<a href="../../index.html#about">{escape(name)}</a>')
        else:
            author_links.append(escape(name))
    byline = ' <b aria-hidden="true">·</b> '.join(f'<span>{name}</span>' for name in author_links)
    nav_title = escape(paper.get('project_nav_title', short))
    section_links = ''.join(f'<a href="#{section.lower()}">{section}</a>'
                            for section in ('Explore', 'Method', 'Results', 'Resources'))
    paper_button = f'<a class="v-button v-button-primary" href="{link(journal)}">{icon("file-earmark-text-fill")} {paper_label} {icon("arrow-up-right")}</a>'
    code_button = f'<a class="v-button" href="{link(code)}">{icon("github")} Code {icon("arrow-up-right")}</a>' if code else ''

    def resource(url, symbol, label, detail, download=False):
        return (f'<li><a href="{link(url)}"' + (' download' if download else '') + f'>{icon(symbol)}'
                f'<span>{escape(label)}<small>{escape(detail)}</small></span>{icon("arrow-right")}</a></li>')

    resources = resource(journal, 'file-earmark-text', f'Read the {paper_label.lower()}', paper['display_venue'])
    if code:
        resources += resource(code, 'github', 'Explore the code', code.removeprefix('https://github.com/'))
    for entry in paper.get('project_resources', []):
        resources += resource(entry['url'], entry['icon'], entry['title'], entry['detail'])
    resources += resource('citation.bib', 'file-earmark-arrow-down', 'Download BibTeX', 'Citation file', download=True)
    citation = escape((project / 'citation.bib').read_text().strip())
    overview = (project / '_overview.html').read_text()
    sections = (project / '_sections.html').read_text()
    style = '<link rel="stylesheet" href="project.css?v=3">' if (project / 'project.css').exists() else ''
    image_data = '<script src="assets/image-cohort.js" defer></script>' if (project / 'assets' / 'image-cohort.js').is_file() else ''
    script = '<script src="project.js" defer></script>' if (project / 'project.js').exists() else ''
    explore_label = paper.get('project_explore_label', 'Explore the study')
    return f'''<link rel="stylesheet" href="../../assets/project-pages.css?v=3">
<link rel="stylesheet" href="../../assets/paper-study.css?v=3">
{style}
<header class="v-nav">
  <nav class="v-nav-inner" aria-label="{escape(short)} project">
    <a class="v-wordmark" href="#overview">{nav_title}</a>
    <div class="v-nav-sections">
      <a class="v-nav-overview" href="#overview" aria-current="location"><span class="v-nav-project-name">{nav_title} </span>Overview</a>
      {section_links}
    </div>
    <a class="v-personal-link" href="../../index.html">Marvin Seyfarth {icon('arrow-right')}</a>
  </nav>
</header>
<article class="v-project">
  <section class="v-section v-landing" id="overview" aria-labelledby="v-title">
    <header class="v-hero quarto-title-block" id="title-block-header">
      <h1 id="v-title">{escape(short)}</h1>
      <p class="v-subtitle">{escape(subtitle)}</p>
      <p class="v-venue">{escape(venue)}</p>
      <p class="v-authors"><span class="study-byline">{byline}</span></p>
      <div class="v-resource-buttons">{paper_button}{code_button}<a class="v-button" href="#resources">{icon('quote')} Cite</a></div>
    </header>
    <div class="study-overview">{overview}</div>
    <a class="v-next" href="#explore">{escape(explore_label)} {icon('arrow-down')}</a>
  </section>
  {sections}
  <section class="v-section v-resources" id="resources" aria-labelledby="resources-title">
    <header class="v-section-heading"><h2 id="resources-title">Resources and citation</h2></header>
    <div class="v-resources-body"><div class="v-resource-layout">
      <div class="v-research-resources"><h3>Research resources</h3><ul>{resources}</ul></div>
      <div class="v-citation" id="citation"><div class="v-citation-heading"><h3>Cite this work</h3>
        <button type="button" class="v-copy" aria-label="Copy BibTeX citation" hidden>{icon('copy')}<span>Copy</span></button>
      </div><pre><code>{citation}</code></pre><p class="v-copy-status study-note" role="status"></p></div>
    </div></div>
    <footer class="v-footer"><a href="../../index.html#{escape(slug)}">All publications</a><a href="#overview">Back to top {icon('arrow-up')}</a></footer>
  </section>
</article>
<script src="../../assets/paper-study.js" defer></script>
{image_data}
{script}'''
