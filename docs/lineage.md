# How the citation map works

A paper’s **lineage** is the set of papers you can reach by following its
references back in time or its citations forward in time. The
[viewer](../viewer/main.js) traces these paths when you select a paper.
The [data pipeline](../pipeline/src/paperlineage/) builds the graph and
positions the papers in advance.

## The citation graph

The pipeline matches Semantic Scholar records to OpenAlex references by DOI.
It builds separate graphs for [Core 29 and All 36](data.md#venue-coverage).

1. Filter out proceedings volumes and session headings using the start of each
   record’s title. For ACM publications, `probe_volumes.py` looks up volume
   titles in Crossref and records companion, adjunct and extended abstract
   volumes in `excluded_volumes.json`.
2. Keep a citation when both papers belong to the collection. For each pair,
   draw the edge from the cited paper to the citing paper.
3. Order papers by year and then by record ID. Keep edges that move forward
   in this order. This gives the map a directed acyclic graph and can omit
   some citations between papers published in the same year.

## Tracing citations

The viewer runs two breadth-first searches from the selected paper.
**Upstream** follows references to earlier papers. **Downstream** follows
links to papers that cite the selected work.

Set **Depth** to 1 to see direct links. The default depth of 2 also includes
references of references and papers that cite the first group of citing
papers. The **all** setting follows each direction as far as the graph allows.

## Finding related papers

Two papers can draw on the same studies even when neither cites the other.
For each candidate, the [reader](../lib/corpus.js) adds the number of
references the pair share to the number of papers that cite both. Each result
lists the records that contributed to its score.

## Reading a year column

Each venue occupies a column within the year. Columns are evenly spaced in
the usual order of the events. Papers from the same venue and year share a
horizontal position.

## Research fields

The map groups papers into fields and subfields using two levels of
[Louvain community detection](https://doi.org/10.1088/1742-5468/2008/10/P10008).
A fixed processing order and random seed make the partition reproducible.
Papers without a field assignment remain searchable. The side panel shows
how many upstream and downstream papers belong to each subfield. Select
a row to highlight those papers.

Routine updates assign a new paper to the most common field among its
citation neighbors, then to a subfield within that field. Ties go to the
lower field index. The pipeline repeats this step for older papers when
their references become available.

When the collection grows by more than 15% since the previous full clustering,
the pipeline recomputes the communities. The initial field labels were
generated with a language model. Each new cluster can inherit a previous
label through one-to-one matching by shared membership (Jaccard similarity
of at least 0.30).

## Local clusters

Local clusters group papers within a single lineage. The viewer removes
edges touching the selected paper so that the remaining connections determine
the groups. It runs Louvain on this smaller graph and displays up to eight
clusters of at least three papers each. The panel reports how many papers
fall outside the displayed groups.

The labels use title terms ranked by [TF-IDF](https://doi.org/10.1108/eb026526),
with document frequencies calculated across the collection. Optional label
generation sends sample titles to Anthropic using a key supplied by the reader.

## Author networks

The map treats a citation as part of a lab thread when the two papers
share a last author. The thread’s depth is the length of
the longest chain of these links, computed by dynamic programming. Shared
last authorship serves as a proxy for continuity across projects.

You can pin up to 15 authors. The authorship filter controls whether a
highlight includes every paper by each person or only papers where they
appear last.

## Citation line weights

The pipeline calculates the **search path count** for each edge by counting
how many paths from a source to a sink pass through that edge. It uses
dynamic programming in log space. The overview combines these weights
with line density. Selecting a paper hides lines outside its lineage.

For the underlying methods, see [Hummon and Doreian (1989)](https://doi.org/10.1016/0378-8733(89)90017-8)
and [Batagelj (2003)](https://arxiv.org/abs/cs/0309023).

## References

- V. Blondel, J.-L. Guillaume, R. Lambiotte, E. Lefebvre (2008).
  *Fast unfolding of communities in large networks.* J. Stat. Mech.
  [doi:10.1088/1742-5468/2008/10/P10008](https://doi.org/10.1088/1742-5468/2008/10/P10008)
- N. P. Hummon, P. Doreian (1989). *Connectivity in a citation network: The
  development of DNA theory.* Social Networks 11(1).
  [doi:10.1016/0378-8733(89)90017-8](https://doi.org/10.1016/0378-8733(89)90017-8)
- V. Batagelj (2003). *Efficient algorithms for citation network analysis.*
  [arXiv:cs/0309023](https://arxiv.org/abs/cs/0309023)
- K. Spärck Jones (1972). *A statistical interpretation of term specificity and
  its application in retrieval.* Journal of Documentation 28(1).
  [doi:10.1108/eb026526](https://doi.org/10.1108/eb026526)
