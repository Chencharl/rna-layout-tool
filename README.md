# RNA Layout Tool

I use this editor to draw reference structures and annotate modified residues. Each base exports as an individual SVG text element, so I can correct a label without redrawing the molecule.

[Open the editor](https://rna-layout-tool.vercel.app/) · [Browse the layout guide](docs/layout-guide.md)

| Human mitochondrial tRNA-Ser(AGY) | Human 5S rRNA |
| :---: | :---: |
| ![Mitochondrial tRNA-Ser with its short D region in the Bubble style](docs/mt-trna-ser-agy-bubble.svg) | ![Human 5S rRNA reference layout with base-pair lines in the Publication style](docs/rrna-5s-publication.svg) |

The left example shows how the cloverleaf accommodates a missing D arm. The right example follows the published layout of 5S rRNA. Both are exports from the editor.

## Draw a figure

1. Choose a preset and load its reference sequence or paste your own. Check the numbering and pairing against your reference.
2. Select a residue to annotate it. For multi-character modifications, separate the residues with spaces, as in `G U U A A G A U m1G m2G C`.
3. Use **Bubble** to inspect individual residues or **Publication** for plain letters and pairing lines. Export SVG for further editing, PNG for a quick image or figure JSON to resume later.

Pairing comes from a template or the dot-bracket structure you supply. The editor does not predict folding or infer modifications from a sequence.

## Reference layouts

The editor includes a tRNA cloverleaf, the 22 human mitochondrial tRNAs, human 5S and 5.8S rRNA, U1, U2, U4, U5 and U6 snRNA, and U8 snoRNA. Linear strands, hairpins and a free canvas are also available.

The [layout guide](docs/layout-guide.md) pairs reference diagrams with editor output and documents coordinates, modification codes and template limitations. The [source diagrams](docs/reference/) retain their original attribution.

## Run locally

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm run test:structure` to check the templates and `npm run build` to build the app.
