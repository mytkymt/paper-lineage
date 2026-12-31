# Data access and updates

## Download records

The website serves HTML, JSON and BibTeX from the same data as the map.
The [field index](https://hci-research-trails.vercel.app/fields/all?format=json)
lists each field’s name, paper count and links to its records.

- [Field JSON](https://hci-research-trails.vercel.app/fields/all/gesture-elicitation-recognition?format=json)
  includes all papers in the field and their direct citation links.
  Add `&page=1` and follow `next` to read 50 records at a time.
- [Paper JSON](https://hci-research-trails.vercel.app/papers?scope=all&paper=10.1145%2F1294211.1294238&format=json)
  lists the paper’s references and the papers that cite it.
- [Related papers](https://hci-research-trails.vercel.app/papers?scope=all&paper=10.1145%2F1294211.1294238&related=1&format=json)
  are ranked by the sum of shared references and papers that cite both works.
  Each result includes the identifiers behind those counts.
- [BibTeX](https://hci-research-trails.vercel.app/fields/all/gesture-elicitation-recognition?format=bib)
  exports a field or a single paper. Add `q` to a field URL to limit the export to matching records.

For search parameters, identifiers and pagination, see the
[graph access guide](https://hci-research-trails.vercel.app/llms.txt).

## Venue coverage

The core collection includes CHI, PACM HCI, UIST, DIS, IUI, CSCW, TEI, IMWUT,
UbiComp, CHI PLAY, MobileHCI, TOCHI, IDC, C&C, AutomotiveUI, ETRA, VRST, ISS,
EICS, GROUP, ICMI, UMAP, RecSys, IMX, ISWC, COMPASS, CUI, SCF and HRI.
UMAP coverage begins in 2016.

The extended collection adds papers from ASSETS, IEEE VR, ISMAR, SIGGRAPH,
TOG, IJHCS and IEEE Transactions on Haptics with a citation link to the core.
Field boundaries and names can differ between collections. The pipeline
excludes identified companion, adjunct and extended abstract volumes.
See [the citation graph](lineage.md#the-citation-graph) for filtering rules.

## Refresh the collections

The [weekly workflow](../.github/workflows/update-corpus.yml) checks for new
papers. Rebuilds run at least 21 days apart, once 300 papers have been added
or 56 days have passed with at least one new paper. A rebuild refreshes
recent reference lists, checks venue coverage and field names, and tests
both collections before publishing.

To run the updater locally, install [uv](https://docs.astral.sh/uv/) and
follow the [pipeline setup](build-your-own.md).

```sh
cd pipeline
uv run python -m paperlineage.update --check
```

Use `--force` in place of `--check` to rebuild both collections.

## Search indexing

The [sitemap](https://hci-research-trails.vercel.app/sitemap.xml) lists field
directories and paper pages. A paper with a unique DOI, title, authors and
field assignment uses its All 36 page as the canonical URL. Search results
and related-paper lists are excluded from indexing.

After deployment, the [discovery workflow](../.github/workflows/discovery.yml)
checks the production commit, both collections and the IndexNow verification
file. It compares page fingerprints with the previous snapshot and sends
changed URLs to IndexNow. Run `node tools/indexnow.js` from the repository
root to preview the changes locally.
