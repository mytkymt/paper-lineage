# HCI Research Trails

HCI Research Trails is an interactive map of human–computer interaction research.
Start with a paper to see which studies it cites and which later papers cite it.
Start with a topic to see how research in that area has developed over time.

[Open the map](https://hci-research-trails.vercel.app/) ·
[Browse research fields](https://hci-research-trails.vercel.app/fields/all) ·
[Watch the two-minute tour](https://hci-research-trails.vercel.app/docs/media/tutorial.mp4)

## Find related papers

Suppose you’re looking for ways to recognize hand-drawn gestures. You know the
[$1 recognizer paper](https://hci-research-trails.vercel.app/papers?scope=all&paper=10.1145%2F1294211.1294238)
and want to find other approaches.

1. Open the paper and follow **References** to earlier work or **Cited by** to later studies.
2. Open [Related papers](https://hci-research-trails.vercel.app/papers?scope=all&paper=10.1145%2F1294211.1294238&related=1).
   Expand the entry for *Protractor* to see which sources the two papers share and which studies cite both.
3. Browse [Gesture Elicitation & Recognition](https://hci-research-trails.vercel.app/fields/all/gesture-elicitation-recognition)
   for recent papers in the same field. Filter by title or author and download the results as **BibTeX**.

## Read the map

[![Citation map with publication years along the bottom and research areas down the left](docs/media/overview.png)](https://hci-research-trails.vercel.app/)

Each dot represents a paper. Time runs from left to right. Horizontal bands group
papers that are connected by citations.

- **Select a paper** to trace its citation network. A ring marks your selection.
  Green circles show earlier work and orange squares show later work.
  Adjust the depth to follow citations through more than one paper.
- **Select a field** to see its most cited papers and the authors who publish there.
- **Search for an author** to highlight their publications. Pin several names to
  compare their work across topics and years.
- **Lock view** keeps the highlighted network in place while you open other papers.
  Use the arrow keys to move between them.

## Coverage

[Core 29](https://hci-research-trails.vercel.app/fields/core) covers 29 conferences
and journals in human–computer interaction, including CHI, UIST, CSCW and DIS.
[All 36](https://hci-research-trails.vercel.app/fields/all) adds papers from seven
other venues that cite or are cited by papers in the core collection.

The map uses publication records from [Semantic Scholar](https://www.semanticscholar.org/)
and citation links from [OpenAlex](https://openalex.org/). Both ends of a link must
be in the selected collection. Each paper’s DOI leads to the publisher’s page.

[How the map is built](docs/lineage.md) ·
[Data access and updates](docs/data.md)

## Run locally

With Node.js 20 or later, run the following commands from the repository root.

```sh
node --test tests/*.test.js
node tools/serve.js
```

Open [localhost:8137](http://127.0.0.1:8137/). Both collections are included in
the repository. To adapt the map to another research area, see
[Build a map for your own field](docs/build-your-own.md).

## License

The code is available under the [MIT License](LICENSE).
