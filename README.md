# HCI Research Trails

**Live: https://hci-research-trails.vercel.app**

An interactive map of HCI research — **about 63,500 papers and 546,000 citations
(1975–2026)**, laid out along time on a single WebGL canvas. The 29 venues that ACM
SIGCHI sponsors are included whole; seven neighbouring ones join through their citation
links to that core, and one switch drops back to the SIGCHI corpus alone (about 54,000 papers).
Research areas appear as named horizontal bands; citations flow left to right.

![Overview](docs/media/overview.png)

## Browse and export the citation graph

[Core fields](https://hci-research-trails.vercel.app/fields/core) ·
[All fields](https://hci-research-trails.vercel.app/fields/all) ·
[AI access guide](https://hci-research-trails.vercel.app/llms.txt)

The text reader works without JavaScript. Open a sub-field to browse every
paper, newest first. Each paper links to its direct references, citing papers
and a ranked list of papers that share references or are cited together.
Inspect the intermediate papers to see why a result appeared. A link is a
discovery aid. Verify claims in the original work.

- [Playful Food Experiences](https://hci-research-trails.vercel.app/fields/core/playful-food-experiences)
  offers all matching records and direct neighbor IDs with `?format=json`.
  Add `&page=1` and follow `next` for chunks of 50. Use `?format=bib` for draft BibTeX.
- [Search](https://hci-research-trails.vercel.app/papers?scope=core&q=food+fabrication)
  includes papers without cluster assignments. The same `q` filter works within a sub-field.
- [Paper JSON](https://hci-research-trails.vercel.app/papers?scope=core&paper=10.1145%2F3800645.3812893&format=json)
  returns both directions. Follow `json` on each neighbor, or append `&format=json`
  to `relatedUrl` for two-step evidence. Keep the same scope and snapshot.
- The read-only Vercel function loads the deployed map files on first use.
  A corpus update refreshes the reader and catalog with the next deployment.
  Run `node --test tests/*.test.js` to check both datasets and the reader routes.

### Discovery after a corpus update

Sub-field overviews report counts by venue and publication year. They also
list recurring title phrases and rank works by the number of cluster members
that cite them directly. The two lists distinguish within-field citations
from connections to other fields. These counts describe the selected corpus.
The same data appear in `overview` on the first JSON page.

The sitemap includes both field catalogs and eight partitions of paper URLs.
The All view is the preferred paper page for records with a unique DOI,
title, authors and a cluster. Filtered searches and recommendation lists
stay accessible to readers but are excluded from indexing.

The weekly update tests the rebuilt corpus before publishing. After a main push or successful weekly update,
the discovery workflow verifies the production commit, both live corpus
snapshots and the public IndexNow verification file. It submits changed URLs
in batches and caches fingerprints after acceptance. The first run announces
the home page and field guides. Existing paper URLs enter via the sitemap.
A cache miss uses the parent commit. Run `node tools/indexnow.js` for a
local dry run. An accepted notification does not guarantee search placement.

## 1. Trace a paper's lineage

![A paper's lineage](docs/media/trail-paper.png)

- Click any paper: everything it builds on (upstream) and everything that later built
  on it (downstream) lights up.
- The side panel breaks the lineage down by research trend, with upstream:downstream
  ratio bars — click a trend to filter the view to it.
- **Local clusters** split the lineage by its own citation structure — UltraHaptics'
  descendants, for instance, resolve into branches like VR haptics, mid-air
  ultrasound, EMS and levitation.
- Right-click a paper for DOI and copy actions.
- Upstream and downstream each scroll inside the panel, so it always fits the screen.
- How all of this is computed: [docs/lineage.md](docs/lineage.md).

### Lock the view and read across it

![Lock view](docs/media/trail-lock.png)

**Lock view** (or the L key) freezes the highlight. The button sits in the bar along the
top, next to what you are looking at now and the ◀ ▶ steppers, in the same place
whether the view is locked or not. You can click
through other papers — or walk the whole frozen lineage in date order with ◀ ▶ and the
arrow keys — and read each one's panel while the map keeps showing the lineage you are
comparing against. A ring marks the paper you are on, and releasing returns you to the view you
locked. Clicking outside the frozen set does nothing — the badge flashes to say why —
and double-clicking a paper inside it moves the lock there, so the comparison can
follow wherever the reading takes you.

## 2. Follow people

![People and their lab threads](docs/media/trail-person.png)

- Search names to add them to the legend (up to 15 people).
- Click them and their papers light up across the map, with same-lab citations (same
  last author at both ends) drawing the lab's thread through the decades.
- Focus one or several people: only their papers stay bright, and the panel shows each
  person's sub-fields and most cited work side by side.
- A toggle switches between "any authorship" and "last-author only".
- Clicking one of their papers drops into its lineage. The bar along the top names what
  you are looking at now, and ‹ (or ⌘[) walks back through everywhere you have been —
  people, fields and every paper you opened — until you are back at the whole map.

## 3. Explore the field

![Sub-fields opening under zoom](docs/media/trail-field.png)

- 16 bands and 134 sub-fields, all named; labels appear as you zoom (14 and 116 with
  the core corpus alone).
- Browse them all from the **Fields tree** (or search them by name): selecting a field
  highlights its papers and lists both its most cited work and everyone publishing in it.
- **Shift+scroll zooms topics without stretching time**; Alt+scroll zooms time only.
- Search any topic ("haptic", "fabrication") to see where and when it lives on the map,
  with related-term suggestions.
- Colour by people & labs, or by venue.

## Share what you are looking at

**Share** offers the plain link by default. Tick "Link to this view" and it also
carries the selected paper, the people and the camera — a particular lineage can be
sent to a co-author or cited in a talk.

## Tutorial

Nineteen seconds of it moving — no narration, just the parts that light up:

![Highlights](docs/media/tour-fast.gif)

The same beats as stills, one per section, are in
[docs/media/highlights/](docs/media/highlights): searching and tracing a paper, opening
the depth one hop at a time, filtering the lineage by field, locking the view to read
across it, stacking five people, walking the Fields tree, and recolouring by venue.

The **Tutorial** link in the panel plays the full 120-second walkthrough
([docs/media/tutorial.mp4](docs/media/tutorial.mp4)), which is also available as a
[full-speed GIF](docs/media/tour.gif).

## Reading the map

- **x-axis = publication year.** Citations only ever flow left to right.
- **Bands = citation communities**, sized by paper count and named down the left edge.
- **Bright routes = main paths** (edges weighted by search path count).
- **Dot size = citations.** Colour belongs to the people you have selected.

## Data notes

Core corpus: every conference that ACM SIGCHI sponsors or co-sponsors (the list on
sigchi.org/conferences) plus SIGCHI's journals — CHI, PACM HCI, UIST, DIS, IUI, CSCW,
TEI, IMWUT, UbiComp, CHI PLAY, MobileHCI, TOCHI, IDC, C&C, AutomotiveUI, ETRA, VRST,
ISS, EICS, GROUP, ICMI, UMAP, RecSys, IMX, ISWC, COMPASS, CUI, SCF and HRI. The rule is
applied as it stands: SUI, Interactive Health, EduCHI and CritiCo have no usable record
in Semantic Scholar, and Collective Intelligence is indexed there as a journal, so those
five are missing; UMAP enters from its ACM years (2016 on). Seven more venues — ASSETS
(sponsored by SIGACCESS), IEEE VR, ISMAR, SIGGRAPH, TOG, IJHCS and IEEE ToH — ship on
top of that core but only partially: a paper joins if it has at least one citation link
to the core, and the UI marks them as such. **Venues** in the panel switches between
**All 36** and **Core 29** (`?venues=core` does the same from a link).

Companion tracks are left out: Extended Abstracts, Adjunct and Companion volumes hold
posters, late-breaking work, demos and workshop papers, which would fill the map with
barely-cited dots. The pipeline resolves every ACM volume title through Crossref once
and drops the 161 volumes that match — about 2,400 papers. About 75% of references point outside these venues and are excluded —
the UI states this wherever it limits what you see (an empty upstream list means the
paper cites work outside the corpus, not missing data). Band names are LLM-generated
once and committed; everything else is computed deterministically from citation data.

## Running locally

```bash
# Node.js 20+ with no dependencies. Open http://127.0.0.1:8137/
node tools/serve.js
```

The committed `data/viz/` is all the viewer needs. To rebuild from the public APIs
(Semantic Scholar for the corpus, OpenAlex for citations):

```bash
cd pipeline
uv run python -m paperlineage.fetch_corpus    # ~10 min, resumable
uv run python -m paperlineage.fetch_refs      # ~40 min, resumable
uv run python -m paperlineage.build_graph
uv run python -m paperlineage.spc
uv run python -m paperlineage.layout --mode community
```

Every stage is deterministic (fixed seeds) and reports everything it drops.

## Keeping it current

A weekly GitHub Action (`.github/workflows/update-corpus.yml`) re-fetches the venue
lists and rebuilds the map once enough has arrived — 300 new papers, or anything new
after eight weeks — and never more often than every three weeks, since each rebuild
commits about 30 MB. Nobody reviews it, so the build has to clear a gate first
(`verify_build.py`): paper and citation counts within bounds of the last build, no
venue suddenly thinner, new DOIs from the publisher that venue normally uses, no
unnamed or duplicate fields. A build that fails is not pushed and an issue is opened;
the live map stays as it was.

Three things keep an unattended rebuild recognisable afterwards. The fields do not
move: a routine update keeps the previous partition and places each new paper in the
band most of its citations point into, because re-running Louvain reshuffled about a
quarter of the fields for a 0.2% change in papers. A full re-clustering happens only
when the corpus has grown 15% since the last one (or with `layout --recluster`), and
then names follow the *papers*, not the keywords — each new cluster takes the name of
the previous cluster it overlaps most, with a keyword-built name as the last resort.
And recent papers whose reference lists were empty when first fetched are fetched
again each time: OpenAlex fills those in months late, and about a fifth of the current
year's papers start out with none.

```bash
uv run python -m paperlineage.update --check   # fetch and report, do not rebuild
uv run python -m paperlineage.update --force   # rebuild now
```

**Want this map for your own field?** The venue list is the only HCI-specific
part — see [docs/build-your-own.md](docs/build-your-own.md).

## Documentation

[How lineage is computed](docs/lineage.md) explains the algorithms;
[build a map for your own field](docs/build-your-own.md) covers adapting the
pipeline to another research area.
The repository / development name is `paper-lineage`.

## License

MIT
