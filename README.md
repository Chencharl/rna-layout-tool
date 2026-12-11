# RNA Layout Tool

Publication-focused RNA figure editor for drawing clean RNA secondary-structure maps from explicit sequences, fixed templates, and manual annotations.

This is a structure plotting tool, not a structure prediction tool. The intended workflow is:

```text
reference sequence + fixed structure template + annotation table -> publication-style RNA figure
```

## Current Capabilities

- Draws tRNA cloverleaf figures using stable Sprinzl-style template slots. The D, anticodon and T loops are circles sized to the number of bases they hold; a long variable arm is a straight helix with a round loop.
- Draws human 5S and 5.8S rRNA on the base positions of their published secondary-structure diagrams.
- Draws human U1, U2, U4, U5 and U6 snRNA and U8 snoRNA the same way, from their published diagrams.
- Sizes the canvas to the figure, so long molecules fit; the canvas can be panned by dragging its background and zoomed with Ctrl + scroll or a pinch.
- Displays nucleotides as editable SVG text for publication output.
- Draws base-pairing lines from template-defined pairs or user-provided dot-bracket input.
- Recognizes lab modification codes and symbols from `symblol_notebook/symbol_mapping.csv`.
- Shows that table in the editor as a searchable dictionary: which modified residues the figure contains and where, and a click to place a residue on the selected base.
- Titles a figure after its layout (`tRNA cloverleaf working layout`, `5S rRNA working layout`); the title follows the layout until you type your own.
- Supports manual display position labels, including ambiguous tRNA positions such as `17A`, `20A`, and `20B`.
- Supports separate annotation layers for modifications, bisulfite candidates, terminal chemistry, isoforms, truncations, and extensions.
- Exports SVG, PNG, and figure JSON.

## Layout Presets

- `tRNA Cloverleaf`
- `rRNA 5S Secondary Structure`
- `rRNA 5.8S Secondary Structure`
- `snRNA U1`, `U2`, `U4`, `U5`, `U6` and `snoRNA U8 Secondary Structure`
- `mRNA Linear Strand`
- `miRNA Hairpin`
- `Free canvas`

The old artificial `rRNA Compact Fold` behavior has been replaced. The rRNA presets use fixed coordinate templates taken from published diagrams and do not generate spiral, circular, force-directed, or random folds.

## Where Each Figure Comes From

Every preset figure is checked against a published secondary-structure diagram of the same molecule. The published diagrams are kept in `docs/reference/` as RNAcentral serves them, so each figure can be compared with its source; only the opening `<svg>` tag of each file was replaced, to frame the drawing and give it a white background.

| Figure | Published diagram | What the tool takes from it |
| --- | --- | --- |
| Human 5S rRNA | RNAcentral [URS000002B0D5](https://rnacentral.org/rna/URS000002B0D5/9606), drawn by R2DT from the Comparative RNA Web Site (CRW) template `d.5.e.B.taurus` | Pairing and the position of every base |
| Human 5.8S rRNA | RNAcentral [URS00006CE1FB](https://rnacentral.org/rna/URS00006CE1FB/9606), drawn by R2DT from the RiboVision template `HS_LSU_3D` | Pairing and the position of every base |
| Human U1 snRNA (164 nt) | RNAcentral [URS000032B6B6](https://rnacentral.org/rna/URS000032B6B6/9606), drawn by R2DT from Rfam `RF00003` | Pairing and the position of every base |
| Human U2 snRNA (188 nt) | RNAcentral [URS00003EE995](https://rnacentral.org/rna/URS00003EE995/9606), Rfam `RF00004` | Pairing and the position of every base |
| Human U4 snRNA (144 nt) | RNAcentral [URS00003F07BD](https://rnacentral.org/rna/URS00003F07BD/9606), Rfam `RF00015` | Pairing and the position of every base |
| Human U5 snRNA (116 nt) | RNAcentral [URS00006D109F](https://rnacentral.org/rna/URS00006D109F/9606), Rfam `RF00020` | Pairing and the position of every base |
| Human U6 snRNA (106 nt) | RNAcentral [URS000035C796](https://rnacentral.org/rna/URS000035C796/9606), Rfam `RF00026` | Pairing and the position of every base |
| Human U8 snoRNA (136 nt) | RNAcentral [URS000075D637](https://rnacentral.org/rna/URS000075D637/9606), Rfam `RF00096` | Pairing and the position of every base |
| tRNA cloverleaf (examples: yeast and human tRNA-Phe) | RNAcentral [URS000011107D](https://rnacentral.org/rna/URS000011107D/4932) and [URS000029CCC5](https://rnacentral.org/rna/URS000029CCC5/9606), drawn by R2DT from the GtRNAdb template `E_Phe` | Pairing and the arrangement of the arms; base positions are the tool's own Sprinzl slots |

For the rRNA, snRNA and snoRNA figures the tool does not arrange anything: each base sits where the published diagram puts it, and the diagram is only scaled, by one factor, to the size the theme needs. The tests check this position by position.

Sources: R2DT ([doi:10.1038/s41467-021-23555-5](https://doi.org/10.1038/s41467-021-23555-5)), CRW ([doi:10.1186/1471-2105-3-2](https://doi.org/10.1186/1471-2105-3-2)), RiboVision ([doi:10.1039/c3fd00126a](https://doi.org/10.1039/c3fd00126a)), Rfam ([doi:10.1093/nar/gkae1023](https://doi.org/10.1093/nar/gkae1023)), GtRNAdb ([doi:10.1093/nar/gkv1309](https://doi.org/10.1093/nar/gkv1309)), MODOMICS ([doi:10.1093/nar/gkaf1284](https://doi.org/10.1093/nar/gkaf1284)). RNAcentral releases its data under CC0.

## tRNA Notes

tRNA layout uses a Sprinzl-style scaffold, but some positions need human judgment. In particular, positions such as `17`, `17A`, `20`, `20A`, and `20B` should be manually confirmed.

Click a base on the canvas and use the `Position` tab on the right:

- `Shown label`: the label shown on the figure.
- `Reference slot`: the template slot used as a coordinate reference.

This lets the user decide whether a nucleotide should be labeled `17A`, `20B`, left blank, or given another lab-specific label.

## 5S rRNA Notes

The 5S rRNA preset is template-based:

```text
position | base | x | y | paired_with | region | optional label
```

The first implementation targets 120 nt 5S rRNA. If the input sequence length is not 120, the app shows a warning and keeps the fixed template visible instead of drawing a broken partial structure.

The 5S figure is the published diagram of human 5S rRNA, restyled:

- Sequence: human 5S rRNA, positions 1-120 (GenBank X71804.1; RNAcentral URS000002B0D5).
- Structure: the secondary structure RNAcentral publishes for that sequence, drawn by R2DT from the CRW comparative model. It has 35 base pairs, 30 Watson-Crick and 5 G·U on the human sequence, with helix I pairing 1-9 with 110-118.
- Base positions: taken from the same diagram. Helix I stands upright at the top with both ends pointing up, the 5′ strand on the right. The helix II/III arm runs to the right and the helix IV/V arm runs straight down, in line with helix I. Loop C at the end of the right arm is round. The internal loops B and E are drawn as in the diagram, not as circles: the two helices each loop joins stay in one line, and loop E is clearly longer than it is wide.

Nothing here is predicted or arranged by the tool.

| Published diagram (RNAcentral, R2DT) | Publication | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human 5S rRNA](docs/reference/rnacentral-URS000002B0D5-human-5S.svg) | ![Human 5S rRNA, Publication theme](docs/rrna-5s-publication.svg) | ![Human 5S rRNA, Bubble theme](docs/rrna-5s-bubble.svg) |

Sequences from other species are drawn on the same pairing; pairs that are not Watson-Crick or G·U for the pasted sequence are marked.

## 5.8S rRNA Notes

The 5.8S preset has 153 canonical positions: human 5.8S rRNA, GenBank U13369.1 positions 6624-6776 (RNAcentral URS00006CE1FB).

The pairing is the published human structure and is not predicted by the tool. It is the secondary structure RNAcentral gives for that sequence, drawn by R2DT from the RiboVision template, which is derived from the three-dimensional structure of the ribosome: 20 base pairs, 19 Watson-Crick and 1 G·U. 19 of the 20 are also in the Rfam RF00002 comparative consensus (European LSU rRNA database, PMID 11125083).

Positions 1-40 and 136-153 are unpaired in a standalone 5.8S figure. In the ribosome these ends pair with 28S rRNA.

Input is aligned to the 153-nt reference by sequence identity, so extra bases at either end do not shift the template. The mature 157-nt human 5.8S maps with one extra 5′ base and three extra 3′ bases (CUU), drawn unpaired. When the input does not resemble the reference, the 3′ ends are aligned instead.

Base positions come from the same published diagram. The 5′ strand runs down from the top left, bends down and to the right, then rises into helix B. Helix B stands upright; the junction above it carries the small hairpin on the left and the long-loop hairpin on the upper right. The strand continues down and to the right past a second small hairpin to the GC-rich hairpin, which leans up and to the right, and the 3′ strand runs off to the right.

Two things differ from the published diagram, both at the ends. Its template starts at position 3 and squeezes positions 1 and 2 onto that spot; here they continue the line of the 5′ strand. Extra bases beyond either end (the mature form, a 5′-extended form) continue the strand they extend, one step apart.

| Published diagram (RNAcentral, R2DT) | Publication | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human 5.8S rRNA](docs/reference/rnacentral-URS00006CE1FB-human-5_8S.svg) | ![Human 5.8S rRNA, Publication theme](docs/rrna-5_8s-publication.svg) | ![Human 5.8S rRNA, Bubble theme](docs/rrna-5_8s-bubble.svg) |

## snRNA and snoRNA Notes

The six presets draw the human reference sequences on the diagrams RNAcentral publishes for them. Those diagrams follow the consensus structure of the Rfam family, so a figure shows the pairs of that consensus and nothing else:

| Preset | Length | Pairs (Watson-Crick + G·U) | Shape of the published diagram |
| --- | --- | --- | --- |
| U1 snRNA | 164 nt | 45 (40 + 5) | four-way junction of stem-loops 1 to 3, then stem-loop 4 |
| U2 snRNA | 188 nt | 41 (38 + 3) | stem-loops along one long strand |
| U4 snRNA | 144 nt | 21 (20 + 1) | two stem-loops along one long strand |
| U5 snRNA | 116 nt | 30 (28 + 2) | one long stem-loop with internal loops, then a short 3′ stem-loop |
| U6 snRNA | 106 nt | 5 (5 + 0) | the 5′ stem-loop, then a single strand |
| U8 snoRNA | 136 nt | 24 (22 + 2) | three stem-loops along one long strand |

Two things follow from using the consensus as published:

- U6 is drawn with its 5′ stem-loop only. The Rfam consensus for U6 has no other helix, so the internal stem-loop known from the literature is not in the published diagram and is not drawn. Pairs can be added by hand with `Edit pairs`.
- U2, U4, U6 and U8 are long, flat figures (U6 is about 90 bases wide and 8 high). The canvas takes the shape of the figure; zoom in and pan to work on one part.

A preset draws its reference sequence. A pasted sequence of the same length is written onto the same positions, so modified residues can be marked; a sequence of another length shows the reference with a notice, because the published diagram has no place for extra or missing bases.

| Published diagram (RNAcentral, R2DT) | Publication | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human U1 snRNA](docs/reference/rnacentral-URS000032B6B6-human-U1.svg) | ![Human U1 snRNA, Publication theme](docs/snrna-u1-publication.svg) | ![Human U1 snRNA, Bubble theme](docs/snrna-u1-bubble.svg) |
| ![Published secondary-structure diagram of human U5 snRNA](docs/reference/rnacentral-URS00006D109F-human-U5.svg) | ![Human U5 snRNA, Publication theme](docs/snrna-u5-publication.svg) | ![Human U5 snRNA, Bubble theme](docs/snrna-u5-bubble.svg) |

Human U6 snRNA, published diagram and Bubble theme:

![Published secondary-structure diagram of human U6 snRNA](docs/reference/rnacentral-URS000035C796-human-U6.svg)

![Human U6 snRNA, Bubble theme](docs/snrna-u6-bubble.svg)

The other figures are in `docs/` (`snrna-u2-*`, `snrna-u4-*`, `snorna-u8-*`) next to their published diagrams in `docs/reference/`.

The Publication style draws every base exactly at its published place. In the Bubble theme unpaired bases are drawn slightly off it where the published diagram sets them closer together than one circle is wide: hairpin loops open by a few pixels, and a base bulged out of a helix (in U1, U2 and U4) moves outward by up to about two thirds of a base spacing. Paired bases never move.

## Modification Input

The sequence parser recognizes both standard bases and modification tokens. Examples:

```text
Gm
m1A
m7G
ms2i6A
D
psi
K   -> m1G
B   -> Cm
J   -> Um
P   -> psi
T   -> m5U
*   -> ms2i6A
```

Numbers in modification symbols are rendered as superscripts on the canvas, for example `i6A` and `m7G`.

## Display Themes

Two figure styles are available:

- `Publication`: no circles. Each base is a plain letter, with clean pairing lines; manuscript-friendly output.
- `Bubble`: one circle per nucleotide with the base letter inside, a thin backbone, a line for Watson-Crick pairs and a dot for G·U pairs. Modified positions are outlined in red and labelled outside the figure; anticodon positions 34-36 are blue. Turn on `Numbers on modified positions` to add the position number to each modification label.

The former `Light` style is gone; a figure file saved with it opens as `Publication`, with the same coordinates.

![Yeast tRNA-Phe in the Bubble theme](docs/trna-phe-bubble.svg)

The figure above is an unedited `Export SVG` of yeast tRNA-Phe (a public reference sequence) with its 14 known modifications. To reproduce it, paste this into the sequence box with the `tRNA Cloverleaf` preset and pick the `Bubble` theme:

```text
G C G G A U U U A m2G C U C A G D D G G G A G A G C m22G C C A G A Cm U Gm A A yW A psi m5C U G G A G m7G U C m5C U G U G m5U psi C G m1A U C C A C A G A A U U C G C A C C A
```

The cloverleaf follows the published diagram of the same tRNA (RNAcentral URS000011107D, GtRNAdb template; `docs/reference/rnacentral-URS000011107D-yeast-tRNA-Phe.svg`): the same 21 base pairs, acceptor arm up, D arm left, anticodon arm down, T arm right, round loops, and the variable loop between the anticodon and T arms. The tool draws the four arms at right angles, as in the classic cloverleaf, where the published diagram tilts the anticodon and T arms slightly.

A second example, `docs/trna-human-phe-bubble.svg`, is human cytosolic tRNA-Phe: the GtRNAdb gene tRNA-Phe-GAA-1 with CCA (76 nt) and the 17 modified positions MODOMICS lists for human tRNA-Phe. Its pairs are those of the published diagram of that gene (RNAcentral URS000029CCC5; `docs/reference/rnacentral-URS000029CCC5-human-tRNA-Phe.svg`). It can be pasted as one string of one-letter codes:

```text
GCCGAAAUALCUC"GDDGGGAGAGCRPPAGABU#AAWAPCUAAAG7DC?CUGGTPCG"UCCCGGGUUUCGGCACCA
```

![Human tRNA-Phe, Bubble theme](docs/trna-human-phe-bubble.svg)

A string of one-letter codes is read one position per character: `?C` above is m5C followed by C. A sequence that is too long for a tRNA is not forced into the cloverleaf silently: the editor says how many bases have no place in it, and when the sequence is the reference of another preset (5S, 5.8S, an snRNA) it offers to switch to that preset.

In the Bubble theme, unpaired bases that would overlap are nudged apart for display only; stored coordinates and paired bases keep their template positions.

### Bubble theme on the rRNA presets

The 5S and 5.8S presets, and the snRNA and snoRNA presets, are the same published drawings in every theme. The Publication style draws them at a tighter size; the Bubble theme draws them larger, so that one circle per base fits. Nothing is re-arranged between themes. Entering or leaving Bubble on one of these presets redraws the figure at the other size, so manual drags are not carried across.

Pair markers follow the sequence: a line is a Watson-Crick pair, a filled dot is G·U, and an open circle is a template pair that is neither for the pasted sequence. The pairing itself comes from the published references named in the 5S and 5.8S notes and is not a structure prediction.

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build
npm run start
```

## Tests

```bash
npm run test:structure
```

The structure test covers tRNA template mapping, modification parsing, dot-bracket pairing, the Bubble theme geometry (no overlapping bubbles or labels on yeast tRNA-Phe), and the published sources of the figures: every base of the 5S, 5.8S, snRNA and snoRNA presets is checked against the position the published diagram gives it, in the text and Bubble sizes, and the pairings of those presets and of yeast and human tRNA-Phe are checked against the published structures. It also checks that the canvas depends on the figure only (the same sequence gives the same figure and canvas whatever was drawn before) and that the exported framing ignores zoom and pan.

## Export Figures

- The export is the whole figure, framed the same way every time. Zooming or panning the canvas does not change it.
- Use `Export SVG` for Illustrator, PowerPoint, manuscript editing, and publication workflows.
- Use `Export PNG` for quick sharing.
- Use `Export JSON` to save sequence, slot mapping, pair edges, modifications, and annotations.

## Deploy To Vercel

Vercel can deploy this repository directly from GitHub.

1. Import the repository in Vercel.
2. Keep the default Next.js settings.
3. Vercel will run `npm run build` automatically.

The included `vercel.json` pins the framework to Next.js.

## Project Structure

```text
src/app/          Next.js app entry and global styles
src/components/   Toolbar, inspector, and SVG canvas
src/lib/          RNA data model, templates, parsers, layout, export helpers
docs/             Exported example figures
docs/reference/   Published diagrams the figures are checked against
scripts/          Layout and renderer regression tests
symblol_notebook/ Lab modification mapping CSV files
```

## Repository

[https://github.com/Chencharl/rna-layout-tool](https://github.com/Chencharl/rna-layout-tool)
