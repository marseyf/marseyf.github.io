#!/usr/bin/env python3
"""Render shared site data into Quarto includes; Python standard library only."""
import json
from pathlib import Path

from homepage import render_homepage, render_masthead

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "_generated"
OUT.mkdir(exist_ok=True)
site = json.loads((ROOT / "_data/site.json").read_text())
papers = json.loads((ROOT / "_data/publications.json").read_text())

(OUT / "home.html").write_text(render_homepage(site, papers) + "\n")
(OUT / "note-header.html").write_text(render_masthead(site["profile"], "../../index.html") + "\n")
