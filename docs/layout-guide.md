# RNA layout guide and source diagrams

[Back to the editor overview](../README.md)

## Current Capabilities

- Draws tRNA cloverleaf figures using stable Sprinzl-style template slots. The D, anticodon and T loops are circles sized to the number of bases they hold; a long variable arm is a straight helix with a round loop.
- Draws the 22 human mitochondrial tRNAs in the same cloverleaf, each base at its published position number, so their short loops, short stems and the missing D arm of mt-tRNA-Ser(AGY) are drawn as they are.
- Draws human 5S, 5.8S, 18S and 28S rRNA on the base positions of their published secondary-structure diagrams. 28S is drawn together with 5.8S, as two chains in one figure.
- Draws human U1, U2, U4, U5 and U6 snRNA and U8 snoRNA the same way, from their published diagrams.
- Sizes the canvas to the figure, so long molecules fit; the canvas can be panned by dragging its background and zoomed with Ctrl + scroll or a pinch. While the view moves, only the view changes: the figure is not drawn again, so a large figure follows the pointer without lag.
- Displays nucleotides as editable SVG text for publication output.
- Draws base-pairing lines from template-defined pairs or user-provided dot-bracket input.
- Recognizes lab modification codes and symbols from `symblol_notebook/symbol_mapping.csv`.
- Shows that table in the editor as a searchable dictionary: which modified residues the figure contains and where, and a click to place a residue on the selected base.
- Titles a figure after its layout (`tRNA cloverleaf working layout`, `5S rRNA working layout`); the title follows the layout until you type your own.
- Supports manual display position labels, including ambiguous tRNA positions such as `17A`, `20A`, and `20B`.
- Supports separate annotation layers for modifications, bisulfite candidates, terminal chemistry, isoforms, truncations, and extensions.
- Exports PNG, SVG, PDF and AI (Adobe Illustrator).

## Layout Presets

- `tRNA Cloverleaf` (cytosolic tRNAs, and the 22 human mitochondrial tRNAs, which it recognises by sequence)
- `rRNA 5S Secondary Structure`
- `rRNA 5.8S Secondary Structure`
- `rRNA 18S Secondary Structure`
- `rRNA 28S Secondary Structure (with 5.8S)`
- `snRNA U1`, `U2`, `U4`, `U5`, `U6` and `snoRNA U8 Secondary Structure`
- `mRNA Linear Strand`
- `miRNA Hairpin`
- `Free canvas`

The old artificial `rRNA Compact Fold` behavior has been replaced. The rRNA presets use fixed coordinate templates taken from published diagrams and do not generate spiral, circular, force-directed, or random folds.

## Where Each Figure Comes From

Every preset figure is checked against a published secondary-structure diagram of the same molecule. The published diagrams are kept in `docs/reference/` as RNAcentral serves them, so each figure can be compared with its source; only the opening `<svg>` tag of each file was replaced, to frame the drawing and give it a white background. For 18S rRNA the two R2DT template files are kept instead, unchanged, with the R2DT licence (`LICENSE-R2DT.txt`).

| Figure | Published diagram | What the tool takes from it |
| --- | --- | --- |
| Human 5S rRNA | RNAcentral [URS000002B0D5](https://rnacentral.org/rna/URS000002B0D5/9606), drawn by R2DT from the Comparative RNA Web Site (CRW) template `d.5.e.B.taurus` | Pairing and the position of every base |
| Human 5.8S rRNA | RNAcentral [URS00006CE1FB](https://rnacentral.org/rna/URS00006CE1FB/9606), drawn by R2DT from the RiboVision template `HS_LSU_3D` | Pairing and the position of every base |
| Human 18S rRNA (1,869 nt) | R2DT template `HS_SSU_3D` (the RiboVision drawing of the human small-subunit rRNA), kept in `docs/reference/` as its two files. Sequence: RefSeq NR_003286.4, RNAcentral [URS0000726FAB](https://rnacentral.org/rna/URS0000726FAB/9606) | Pairing and the position of every base |
| Human 28S rRNA (5,070 nt) with 5.8S rRNA (157 nt) | R2DT template `HS_LSU_3D` (the RiboVision drawing of the rRNA of the human large subunit), kept in `docs/reference/` as its two files. Sequences: RefSeq NR_003287.4, RNAcentral [URS000075EC78](https://rnacentral.org/rna/URS000075EC78/9606), and RefSeq NR_003285.3, RNAcentral [URS0000005270](https://rnacentral.org/rna/URS0000005270/9606) | Pairing and the position of every base |
| Human U1 snRNA (164 nt) | RNAcentral [URS000032B6B6](https://rnacentral.org/rna/URS000032B6B6/9606), drawn by R2DT from Rfam `RF00003`. Pairs corrected to Fig. 1-figure supplement 2A of Kondo et al. 2015, eLife 4:e04986, [doi:10.7554/eLife.04986](https://doi.org/10.7554/eLife.04986) | The position of every base outside the junction; pairing from the eLife figure (three pairs differ from the RNAcentral diagram) |
| Human U2 snRNA (188 nt) | RNAcentral [URS00003EE995](https://rnacentral.org/rna/URS00003EE995/9606), Rfam `RF00004` | Pairing and the position of every base |
| Human U4 snRNA (144 nt) | RNAcentral [URS00003F07BD](https://rnacentral.org/rna/URS00003F07BD/9606), Rfam `RF00015`. 3′ stem-loop from Fig. 1 of Wersig & Bindereif 1990, Nucleic Acids Res 18:6223-6229, [doi:10.1093/nar/18.21.6223](https://doi.org/10.1093/nar/18.21.6223) | Pairing and the position of bases 1 to 126; the 3′ stem-loop (127 to 144) is added from the 1990 figure |
| Human U5 snRNA (116 nt) | RNAcentral [URS00006D109F](https://rnacentral.org/rna/URS00006D109F/9606), Rfam `RF00020` | Pairing and the position of every base |
| Human U6 snRNA (106 nt) | Sequence: RNAcentral [URS000035C796](https://rnacentral.org/rna/URS000035C796/9606). Structure: Fig. 4 (Human U6) of Didychuk, Butcher & Brow 2018, RNA 24:437-460, [doi:10.1261/rna.065136.117](https://doi.org/10.1261/rna.065136.117) | Pairing and the arrangement of the helices; base positions are the tool's own, laid out after that figure |
| Human U8 snoRNA (136 nt) | RNAcentral [URS000075D637](https://rnacentral.org/rna/URS000075D637/9606), Rfam `RF00096` | Pairing and the position of every base |
| tRNA cloverleaf (examples: yeast and human tRNA-Phe) | RNAcentral [URS000011107D](https://rnacentral.org/rna/URS000011107D/4932) and [URS000029CCC5](https://rnacentral.org/rna/URS000029CCC5/9606), drawn by R2DT from the GtRNAdb template `E_Phe` | Pairing and the arrangement of the arms; base positions are the tool's own Sprinzl slots |
| Human mitochondrial tRNAs (22) | Position numbers and modifications: Suzuki et al. 2020, Supplementary Data 4. Pairing checked against tRNAdb release 2026.2 and the RNAcentral diagrams (R2DT, GtRNAdb mitochondrial templates) | The position number of every base, hence which bases pair and how long each loop is; base positions are the tool's own cloverleaf |

For the rRNA, snRNA and snoRNA figures the tool does not arrange anything: each base sits where the published diagram puts it, and the diagram is only scaled, by one factor, to the size the theme needs. The tests check this position by position. U6 snRNA is the one exception; the snRNA notes below say why.

Sources: R2DT ([doi:10.1038/s41467-021-23555-5](https://doi.org/10.1038/s41467-021-23555-5)), CRW ([doi:10.1186/1471-2105-3-2](https://doi.org/10.1186/1471-2105-3-2)), RiboVision ([doi:10.1039/c3fd00126a](https://doi.org/10.1039/c3fd00126a)), Rfam ([doi:10.1093/nar/gkae1023](https://doi.org/10.1093/nar/gkae1023)), GtRNAdb ([doi:10.1093/nar/gkv1309](https://doi.org/10.1093/nar/gkv1309)), MODOMICS ([doi:10.1093/nar/gkaf1284](https://doi.org/10.1093/nar/gkaf1284)), Suzuki et al. 2020 ([doi:10.1038/s41467-020-18068-6](https://doi.org/10.1038/s41467-020-18068-6), CC BY 4.0), tRNAdb ([doi:10.1093/nar/gkag1130](https://doi.org/10.1093/nar/gkag1130), CC BY 4.0), human mitochondrial DNA reference sequence GenBank NC_012920.1. RNAcentral releases its data under CC0.

## tRNA Notes

tRNA layout uses a Sprinzl-style scaffold, but some positions need human judgment. In particular, positions such as `17`, `17A`, `20`, `20A`, and `20B` should be manually confirmed.

Click a base on the canvas and use the `Position` tab on the right:

- `Shown label`: the label shown on the figure.
- `Reference slot`: the template slot used as a coordinate reference.

This lets the user decide whether a nucleotide should be labeled `17A`, `20B`, left blank, or given another lab-specific label.

## Human Mitochondrial tRNA Notes

The 22 tRNAs encoded in human mitochondrial DNA do not fit the frame of a cytosolic tRNA. Their D loops have 3 to 10 bases and their T loops 3 to 9, three of them have a T stem of four pairs, mt-tRNA-Ser(UCN) has an anticodon stem of six pairs and a single base between the acceptor and D stems, and mt-tRNA-Ser(AGY) has no D arm at all. Where a base belongs cannot be worked out from the length of the sequence, so the tool does not guess: it uses the position number published for every base.

How to use it, with the `tRNA Cloverleaf` preset:

- Open `Human mitochondrial tRNAs` in the left panel and pick one of the 22. `With published modifications` loads the modified residues as well.
- Or paste a sequence. It is recognised when it is one of the 22: the mature tRNA, the gene without CCA, mt-tRNA-His with or without the G at -1, DNA or RNA letters, with or without modified residues.
- A sequence that differs from a reference by up to three substituted bases is drawn in the frame of that reference, and the editor names the positions that differ. This is how a variant such as m.3243A>G (A14G of mt-tRNA-Leu(UUR)) is drawn. Insertions and deletions are not recognised; such a sequence is drawn with the general tRNA frame.

What is taken from where:

- Sequences: the genes of the revised Cambridge Reference Sequence (GenBank NC_012920.1), as RNA, with the CCA end that is added after transcription.
- Position numbers and modifications: Suzuki et al. 2020, Supplementary Data 4, which aligns all 22 to the tRNA numbering of Sprinzl. `27a` and `43a` are the extra anticodon-stem pair of mt-tRNA-Ser(UCN); `53i` and `60i` stand for bases the table places after 53 and 60 without a number (mt-tRNA-Lys, mt-tRNA-Ser(AGY)). Where the table gives two residues for a position (A/U at 46 of mt-tRNA-His) the base of the reference sequence is used.
- The drawing: the tool's own cloverleaf (acceptor arm up, D arm left, anticodon arm down, T arm right, round loops sized to their bases). A loop closes on the innermost row of its stem that has a base on both strands. Bases that face each other in a stem and cannot pair (A·C, U·U and so on) keep their place in the stem and get a dashed line. The T stem is drawn close to the acceptor stem, which it follows without a base between them. In mt-tRNA-Ser(AGY), which has no D arm, the anticodon stem stands straight under the acceptor stem and the bases that replace the D arm run down between them in the same column. Modification names are kept off the pair lines and out of the inside of a stem.

Every figure is checked in the tests against two published structures of the same gene: tRNAdb (release 2026.2) and the diagram RNAcentral publishes (R2DT with the GtRNAdb mitochondrial templates). The Watson-Crick and G·U pairs drawn are the same as in tRNAdb for 20 of the 22 and the same as in RNAcentral for 19 of the 21 that have a diagram. The sources themselves differ in the remaining cases, listed in the last column:

| tRNA | Gene | Anticodon | Length with CCA | RNAcentral entry (R2DT template) | What is unusual |
| --- | --- | --- | --- | --- | --- |
| mt-tRNA-Ala | MT-TA | UGC | 72 | [URS000036D40A](https://rnacentral.org/rna/URS000036D40A/9606) (M_Ala) |  |
| mt-tRNA-Cys | MT-TC | GCA | 69 | [URS000018E119](https://rnacentral.org/rna/URS000018E119/9606) (M_Cys) | D loop of 3 bases |
| mt-tRNA-Asp | MT-TD | GUC | 71 | [URS00001FC4D3](https://rnacentral.org/rna/URS00001FC4D3/9606) (M_Asp) |  |
| mt-tRNA-Glu | MT-TE | UUC | 72 | [URS000034E9D0](https://rnacentral.org/rna/URS000034E9D0/9606) (M_Glu) |  |
| mt-tRNA-Phe | MT-TF | GAA | 74 | [URS00003E8921](https://rnacentral.org/rna/URS00003E8921/9606) (M_Phe) | T stem of 4 pairs (no 53, 61) |
| mt-tRNA-Gly | MT-TG | UCC | 71 | [URS00000C6674](https://rnacentral.org/rna/URS00000C6674/9606) (M_Gly) |  |
| mt-tRNA-His | MT-TH | GUG | 73 | [URS00001FBD75](https://rnacentral.org/rna/URS00001FBD75/9606) (M_His) | G at -1 |
| mt-tRNA-Ile | MT-TI | GAU | 72 | [URS000025082B](https://rnacentral.org/rna/URS000025082B/9606) (M_Ile) |  |
| mt-tRNA-Lys | MT-TK | UUU | 73 | [URS000007A90A](https://rnacentral.org/rna/URS000007A90A/9606) (M_Lys) | T loop of 9 bases |
| mt-tRNA-Leu(UUR) | MT-TL1 | UAA | 78 | [URS000061A10B](https://rnacentral.org/rna/URS000061A10B/9606) (M_LeuTAA) | D loop of 10 bases |
| mt-tRNA-Leu(CUN) | MT-TL2 | UAG | 74 | [URS000056BD99](https://rnacentral.org/rna/URS000056BD99/9606) (M_LeuTAG) |  |
| mt-tRNA-Met | MT-TM | CAU | 71 | [URS000006E464](https://rnacentral.org/rna/URS000006E464/9606) (RF00005) | RNAcentral (Rfam model) counts three more pairs: A5·G68, U50·U64, U51·U63 |
| mt-tRNA-Asn | MT-TN | GUU | 76 | [URS00004206E2](https://rnacentral.org/rna/URS00004206E2/9606) (M_Asn) |  |
| mt-tRNA-Pro | MT-TP | UGG | 71 | [URS000002176F](https://rnacentral.org/rna/URS000002176F/9606) (M_Pro) | T stem of 4 pairs; tRNAdb adds 54-60 |
| mt-tRNA-Gln | MT-TQ | UUG | 75 | [URS000019B78E](https://rnacentral.org/rna/URS000019B78E/9606) (M_Gln) |  |
| mt-tRNA-Arg | MT-TR | UCG | 68 | [URS00005983A6](https://rnacentral.org/rna/URS00005983A6/9606) (M_Arg) | T loop of 3 bases |
| mt-tRNA-Ser(UCN) | MT-TS1 | UGA | 72 | [URS000025B782](https://rnacentral.org/rna/URS000025B782/9606) (M_SerTGA) | one base between acceptor and D stems; anticodon stem of 6 pairs (27a-43a); tRNAdb and RNAcentral shift the D stem by one base |
| mt-tRNA-Ser(AGY) | MT-TS2 | GCU | 62 | [URS00002C130C](https://rnacentral.org/rna/URS00002C130C/9606) (no 2D diagram) | no D arm; no diagram at RNAcentral |
| mt-tRNA-Thr | MT-TT | UGU | 69 | [URS00000FCDE9](https://rnacentral.org/rna/URS00000FCDE9/9606) (M_Thr) | T loop of 3 bases |
| mt-tRNA-Val | MT-TV | UAC | 72 | [URS00002D2D8F](https://rnacentral.org/rna/URS00002D2D8F/9606) (M_Val) |  |
| mt-tRNA-Trp | MT-TW | UCA | 71 | [URS000012396D](https://rnacentral.org/rna/URS000012396D/9606) (M_Trp) | T stem of 4 pairs |
| mt-tRNA-Tyr | MT-TY | GUA | 69 | [URS00000F3F5E](https://rnacentral.org/rna/URS00000F3F5E/9606) (M_Tyr) |  |

| Published diagram (RNAcentral) | This tool |
| --- | --- |
| ![Published secondary-structure diagram of the human MT-TL1 gene](reference/rnacentral-URS000061A10B-human-mt-tRNA-Leu-UUR.svg) | ![Human mt-tRNA-Leu(UUR), Bubble style](mt-trna-leu-uur-bubble.svg) |
| ![Published secondary-structure diagram of the human MT-TS1 gene](reference/rnacentral-URS000025B782-human-mt-tRNA-Ser-UCN.svg) | ![Human mt-tRNA-Ser(UCN), Bubble style](mt-trna-ser-ucn-bubble.svg) |
| ![Published secondary-structure diagram of the human MT-TK gene](reference/rnacentral-URS000007A90A-human-mt-tRNA-Lys.svg) | ![Human mt-tRNA-Lys, Bubble style](mt-trna-lys-bubble.svg) |

The published diagrams show the gene with its discriminator base; the tool's figures show the mature tRNA with CCA and the modifications of Suzuki et al. 2020. mt-tRNA-Ser(AGY), which has no diagram at RNAcentral, is checked against tRNAdb only:

![Human mt-tRNA-Ser(AGY), Bubble style](mt-trna-ser-agy-bubble.svg)

The same tRNA in the Letter style is in `docs/mt-trna-leu-uur-letter.svg`. All five are unedited `Export SVG` files.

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

| Published diagram (RNAcentral, R2DT) | Letter | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human 5S rRNA](reference/rnacentral-URS000002B0D5-human-5S.svg) | ![Human 5S rRNA, Letter style](rrna-5s-letter.svg) | ![Human 5S rRNA, Bubble theme](rrna-5s-bubble.svg) |

Sequences from other species are drawn on the same pairing; pairs that are not Watson-Crick or G·U for the pasted sequence are marked.

## 5.8S rRNA Notes

The 5.8S preset has 153 canonical positions: human 5.8S rRNA, GenBank U13369.1 positions 6624-6776 (RNAcentral URS00006CE1FB).

The pairing is the published human structure and is not predicted by the tool. It is the secondary structure RNAcentral gives for that sequence, drawn by R2DT from the RiboVision template, which is derived from the three-dimensional structure of the ribosome: 20 base pairs, 19 Watson-Crick and 1 G·U. 19 of the 20 are also in the Rfam RF00002 comparative consensus (European LSU rRNA database, PMID 11125083).

Positions 1-40 and 136-153 are unpaired in a standalone 5.8S figure. In the ribosome these ends pair with 28S rRNA.

Input is aligned to the 153-nt reference by sequence identity, so extra bases at either end do not shift the template. The mature 157-nt human 5.8S maps with one extra 5′ base and three extra 3′ bases (CUU), drawn unpaired. When the input does not resemble the reference, the 3′ ends are aligned instead.

Base positions come from the same published diagram. The 5′ strand runs down from the top left, bends down and to the right, then rises into helix B. Helix B stands upright; the junction above it carries the small hairpin on the left and the long-loop hairpin on the upper right. The strand continues down and to the right past a second small hairpin to the GC-rich hairpin, which leans up and to the right, and the 3′ strand runs off to the right.

Two things differ from the published diagram, both at the ends. Its template starts at position 3 and squeezes positions 1 and 2 onto that spot; here they continue the line of the 5′ strand. Extra bases beyond either end (the mature form, a 5′-extended form) continue the strand they extend, one step apart.

| Published diagram (RNAcentral, R2DT) | Letter | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human 5.8S rRNA](reference/rnacentral-URS00006CE1FB-human-5_8S.svg) | ![Human 5.8S rRNA, Letter style](rrna-5_8s-letter.svg) | ![Human 5.8S rRNA, Bubble theme](rrna-5_8s-bubble.svg) |

## 18S rRNA Notes

The 18S preset is human 18S rRNA, RefSeq NR_003286.4 (RNA18SN5), 1,869 nt; RNAcentral URS0000726FAB is the same sequence.

Pairing and base positions are those of the R2DT template `HS_SSU_3D`, the human small-subunit template of the RiboVision set ([r2dt-bio/R2DT](https://github.com/r2dt-bio/R2DT), `data/ribovision-ssu`, commit `e5e5128`, Apache-2.0). RiboVision drew these rRNA structures from the three-dimensional structure of the ribosome (Petrov et al. 2014, PLoS One 9:e88222, [doi:10.1371/journal.pone.0088222](https://doi.org/10.1371/journal.pone.0088222)). The two template files are in `docs/reference/` unchanged: `r2dt-HS_SSU_3D-human-18S.tr` (the position of every base) and `r2dt-HS_SSU_3D-human-18S.bpseq` (the pairs). The tool only scales the drawing; the tests compare every position and every pair with those two files.

The template was drawn for a sequence of the same length that differs from NR_003286.4 at two positions, both unpaired: 60 (A in the template, G in the reference) and 140 (C in the template, U in the reference). The preset shows the reference sequence, each base at the template position of the same number.

What the figure does and does not show:

- 470 helix pairs, 412 Watson-Crick and 58 G·U, all nested. These are all the pairs in the template file, and they alone decide where a base is drawn.
- 107 further pairs of the three-dimensional structure, which the template file does not carry: the central pseudoknot, the helices between distant parts of the molecule, and the non-canonical pairs. They are taken from a published list of 163; the other 56 are left out because they cannot be drawn without a line across the figure. See "Pairs of the three-dimensional structure" below.
- As a second source, the pairs were compared with the comparative consensus of Rfam RF01960 (eukaryotic small-subunit rRNA): 330 of the 470 pairs are in it. Of the other 140, 48 involve positions the consensus does not cover, 76 join bases the consensus leaves unpaired, and 16 pair a base with a different partner. The comparison went through the closest sequence of the Rfam seed alignment and is approximate; where the two differ, the figure follows the template.

### Pairs of the three-dimensional structure

The RiboVision map of the human small subunit has a "base pairs" view that joins every pair of the three-dimensional structure with a line, however far apart the two bases are drawn. The preset shows the same pairs without the long lines: nothing is drawn across the figure.

Source: the base-pair table of RiboVision for the human small subunit ([RiboZones/RiboVision](https://github.com/RiboZones/RiboVision), `Tables/interactions/FR3D/HS_SSU_BasePairs.csv`, commit `7db0ae3`; Bernier et al. 2014, Faraday Discuss 169:195-207, [doi:10.1039/c3fd00126a](https://doi.org/10.1039/c3fd00126a)). It is the FR3D annotation (Sarver et al. 2008, J Math Biol 56:215-252, [doi:10.1007/s00285-007-0110-x](https://doi.org/10.1007/s00285-007-0110-x)) of the 18S rRNA in the cryo-EM structure of the human ribosome, PDB 4V6X (Anger et al. 2013, Nature 497:80-85, [doi:10.1038/nature12104](https://doi.org/10.1038/nature12104)). The residue numbers of that structure are the positions of NR_003286.4. Taken from the table: every pair that FR3D classes as a pair and that is not one of the 470 template pairs, 163 in all. The "near" pairs of the table are left out. The list is in `src/lib/rrna18sDiagram.ts` (`RRNA_18S_STRUCTURE_PAIRS`) with the class of each pair.

Each pair has a Leontis-Westhof class (Leontis and Westhof 2001, RNA 7:499-512, [doi:10.1017/s1355838201002515](https://doi.org/10.1017/s1355838201002515)): `c` or `t` for cis or trans, then the edge each base pairs with (`W` Watson-Crick, `H` Hoogsteen, `S` sugar).

How a pair is shown depends on how far apart its two bases are in the drawing, measured in helix pair widths (the distance between the two bases of an ordinary helix pair). The rules are in `src/lib/tertiaryPairs.ts`.

| Pairs | In the list | Drawn | Drawn as |
| --- | --- | --- | --- |
| Central pseudoknot (helix 2): U12–A1199, C13–G1198, C14–G1197 and G10·U1201. The two strands are next to each other in the drawing | 4 | 4 | pair lines like those of a helix; G·U with a dot |
| Non-canonical cis Watson-Crick pairs inside helices (U·U 10, G·A and A·G 10, C·A and A·C 3, C·U and U·C 2) | 25 | 25 | pair line with an open circle |
| Further Watson-Crick and G·U pairs next to a helix | 7 | 7 | six as pair lines; 671–1161 as a partner strand |
| Long-range helix between the 5′ and central domains: 229, 231–236 with 899, 897–892. Its place agrees with the helix between expansion segments 3 and 6 (Alkemar and Nygård 2004, RNA 10:403-411, [doi:10.1261/rna.5135204](https://doi.org/10.1261/rna.5135204)); the table itself gives no helix names | 7 | 7 | partner strand at each of its two places |
| Other Watson-Crick and G·U pairs of distant bases: 87–500, 600–622, 601–621, 656·1156, 666–1145, 667–1144, 1085–1861 | 7 | 7 | partner strands |
| Pairs on a Hoogsteen or sugar edge (`tHS`, `cSS`, `tWH` and the like) | 113 | 57 | thin line with the Leontis-Westhof symbols |

- Pair line: a cis Watson-Crick pair whose bases are at most 2.4 pair widths apart is drawn like a helix pair, in the colours of the style.
- Partner strand: a cis Watson-Crick pair of bases farther apart is drawn twice, once at each base. The base gets a soft orange band, and its partner stands beside it as a small orange copy, joined by a short pair line, with the partner's position number at the ends of the strand. Pairs that stack form one strand: in the loop of expansion segment 3, bases 229–236 carry the small strand 899–892, and in the loop of expansion segment 6, bases 892–899 carry 236–229. A base the helix skips (230, 898) has a copy without a pair line. The 15 such pairs form seven helices, so the figure has 14 partner strands.
- Symbols: a pair on another edge is drawn when its bases are 0.9 to 1.9 pair widths apart and no other base stands on the line between them. The line carries the Leontis-Westhof symbols: a circle for the Watson-Crick edge, a square for Hoogsteen, a triangle for sugar; filled for cis, open for trans. One symbol when both bases use the same edge, otherwise two, each on the side of its own base.
- Not drawn, 56 of the 113: 43 join bases farther apart than 1.9 pair widths, 3 join bases with no room between them for a symbol, and in 10 another base stands on the line. A single such contact between distant parts has no clean drawing in two dimensions; all 163 pairs stay in the list in the source file.
- These pairs never move a base and do not change the size of the bubbles: with `Tertiary pairs` off, both figures are the same files, byte for byte, as before the pairs were added. Position numbers step aside for the marks and the partner strands when they are shown.
- `Tertiary pairs` in the display settings shows or hides them; it is on by default and needs `Pair lines` on. The switch appears only for a figure that has such pairs.
- In `Edit pairs`, a right-click on a pair line removes that pair, as for any other pair.
- Check against a second annotation: 112 of the 163 pairs, with the same class, are in the current FR3D annotation of 4V6X at the BGSU RNA 3D Hub. The 51 others are in the RiboVision table only (an older FR3D run).
- Limit: 4V6X is a cryo-EM model at about 5 Å. At that resolution the class of a non-canonical pair comes from the fitted model, not from density that shows the hydrogen bonds. The pairs are drawn as the published table gives them.

The figure is large: 4,104 × 4,736 px in Bubble and 3,113 × 3,587 px in Letter. The editor opens it fitted to the window; zoom in to read or edit bases. Redrawing 1,869 bases takes a moment, so dragging a base is slower than on the small presets.

| Letter | Bubble |
| --- | --- |
| ![Human 18S rRNA, Letter style](rrna-18s-letter.svg) | ![Human 18S rRNA, Bubble style](rrna-18s-bubble.svg) |

## 28S rRNA Notes

The 28S preset is human 28S rRNA, RefSeq NR_003287.4 (RNA28SN5), 5,070 nt, drawn together with human 5.8S rRNA, RefSeq NR_003285.3 (RNA5-8SN5), 157 nt. RNAcentral URS000075EC78 and URS0000005270 are the same two sequences.

Pairing and base positions are those of the R2DT template `HS_LSU_3D`, the human large-subunit template of the RiboVision set ([r2dt-bio/R2DT](https://github.com/r2dt-bio/R2DT), `data/ribovision-lsu`, commit `e5e5128`, Apache-2.0; Sweeney et al. 2021, Nat Commun 12:3494, [doi:10.1038/s41467-021-23555-5](https://doi.org/10.1038/s41467-021-23555-5)). RiboVision drew these rRNA structures from the three-dimensional structure of the ribosome (Petrov et al. 2014, PLoS One 9:e88222, [doi:10.1371/journal.pone.0088222](https://doi.org/10.1371/journal.pone.0088222)). The two template files are in `docs/reference/` unchanged, and the tests compare every position and every pair with them.

The template sequence is the two reference sequences, 5.8S first and then 28S, with no position that differs.

What the figure does and does not show:

- 1,553 pairs, 1,414 Watson-Crick and 139 G·U, all nested. These are all the pairs in the template file.
- 38 of the pairs join 5.8S and 28S: 5.8S pairs with bases in the first 430 positions of 28S. This is why the two are in one figure. 28S drawn alone would show those 38 bases of 28S as unpaired, which the published structure does not.
- The template has no pseudoknots and no non-canonical pairs. The pairs of the three-dimensional structure beyond the template (as drawn for 18S) are not in this figure.

### Two chains in one figure

- Each chain has its own 5′ and 3′ mark, with the name of the chain beside it.
- Each chain is numbered on its own, from 1. `Position numbers` shows 1, every tenth position and the last position of each chain, so "10" appears once in 5.8S and once in 28S. The panel on the right names the chain of the selected base ("Position 1077 of 28S").
- The backbone is not drawn from the last base of 5.8S to the first base of 28S.
- The sequence box takes the two sequences as one, 5.8S and then 28S (5,227 positions). It also takes one of them alone: a sequence of 5,070 positions is drawn as 28S, and a sequence of 157 positions as 5.8S; the other chain then shows its reference sequence, and a note under the box says so. Entering 28S alone keeps position N of the box at position N of 28S, which is the simpler way to mark modified positions.
- The 5.8S chain here is the 157-nt RefSeq sequence. The `rRNA 5.8S Secondary Structure` preset draws the 153-nt sequence, which is the same without the first base and the last three.

### Parts drawn apart

The published drawing sets three parts of 28S apart from the place where they join the rest: positions 114–159, 1340–1516 and 4735–4964. A backbone line from each of their six ends to its neighbour would be 29 to 70 steps long and would run over other helices.

The figure draws no such line. The backbone stops at both ends, and each end has a short dotted tick and a note that names the base the strand continues with: "to 114" at base 113, and "from 113" at base 114. The six places are 113/114, 159/160, 1339/1340, 1516/1517, 4734/4735 and 4964/4965. Every base stays where the published drawing puts it.

A step counts as drawn apart when it is more than twelve ordinary backbone steps long; the six are 29 to 70 steps long, and no other step in the figure is longer than 6. No other preset has such a step.

The figure is large: 6,812 × 8,436 px in Bubble and 5,144 × 6,361 px in Letter. The editor opens it fitted to the window; zoom in to read or edit bases. Moving and zooming the view is immediate. Redrawing 5,227 bases takes about half a second, so dragging a base is slow.

| Letter | Bubble |
| --- | --- |
| ![Human 28S and 5.8S rRNA, Letter style](rrna-28s-letter.svg) | ![Human 28S and 5.8S rRNA, Bubble style](rrna-28s-bubble.svg) |

## snRNA and snoRNA Notes

The presets draw the human reference sequences on the diagrams RNAcentral publishes for them. Those diagrams follow the consensus structure of the Rfam family, which is built for the whole family and not for the human RNA alone. Each one was therefore compared with the Rfam seed alignment and with a secondary structure of the human RNA in the literature; U2, U5 and U8 are drawn as published, U1 and U4 are corrected and U6 is drawn from a figure in the literature (see below):

| Preset | Length | Pairs (Watson-Crick + G·U) | Shape of the published diagram |
| --- | --- | --- | --- |
| U1 snRNA | 164 nt | 45 (40 + 5) | four-way junction of stem-loops 1 to 3, then stem-loop 4 |
| U2 snRNA | 188 nt | 41 (38 + 3) | stem-loops along one long strand |
| U4 snRNA | 144 nt | 28 (27 + 1) | three stem-loops along one long strand: 5′ stem-loop, central stem-loop, 3′ stem-loop |
| U5 snRNA | 116 nt | 30 (28 + 2) | one long stem-loop with internal loops, then a short 3′ stem-loop |
| U6 snRNA | 106 nt | 29 (16 + 4, and 9 other) | 5′ stem-loop, then the telestem with the internal stem-loop on top of it, the asymmetric bulge to their left, and the 3′ tail |
| U8 snoRNA | 136 nt | 24 (22 + 2) | three stem-loops along one long strand |

U2, U4 and U8 are long, flat figures. The canvas takes the shape of the figure; zoom in and pan to work on one part.

In the snRNPs, U4 pairs with U6 (stems I and II) and U2 and U6 pair in the spliceosome. A figure of one RNA cannot show pairs with another RNA, so those bases are drawn unpaired.

### U1 and U4 snRNA

**U1.** The secondary structure of human U1 drawn from the crystal structures of U1 snRNP (Kondo, Oubridge, van Roon & Nagai 2015, eLife 4:e04986, [doi:10.7554/eLife.04986](https://doi.org/10.7554/eLife.04986), [Fig. 1-figure supplement 2A](https://elifesciences.org/articles/04986/figures)) has the same helix H and the same four stem-loops as the RNAcentral diagram, and differs from it in three places. The preset follows the eLife figure:

| Place | RNAcentral diagram (Rfam consensus) | eLife figure, drawn here |
| --- | --- | --- |
| Four-way junction | G16 pairs with C48, as the last pair of stem-loop 1 | C48 pairs with G91, as the first pair of stem-loop 2; G16 is unpaired |
| Stem-loop 2, lower internal loop | G54 pairs with C86 | C53 G54 A55 and G84 A85 C86 are unpaired |
| Stem-loop 3 | C98 and G110 unpaired, inside the helix | C98 pairs with G110 |

Both structures have 45 pairs, 40 Watson-Crick and 5 G·U. The four-way junction keeps the round loop of the published drawing, with the same ten places on it: G16 and G91 stay where RNAcentral draws them, C47 takes the place A49 had, and stem-loop 1 (17 to 47) and stem-loop 2 (48 to 90) are each turned as one piece by one place around the loop, about 29°. Positions 1 to 16, 91 to 97 and 111 to 164 are where RNAcentral draws them; in stem-loop 3, C98 and G110 are put in line with the helix and the bases 99 to 109 above them are moved up by a fifth of a base step.

**U4.** The Rfam `RF00015` seed consensus has a stem-loop after the Sm site, and the seed alignment contains this very sequence, but the RNAcentral diagram draws bases 127 to 144 as a single strand. The secondary structure of human U4 in Fig. 1 of Wersig & Bindereif 1990 (Nucleic Acids Res 18:6223-6229, [doi:10.1093/nar/18.21.6223](https://doi.org/10.1093/nar/18.21.6223)) shows it as the 3′ stem-loop: 127–144, 128–143, 129–142, 130–141, 131–140, 132–139, 133–138, all Watson-Crick, with the loop U134 A135 C136 G137. The preset adds these seven pairs (the inner four are the ones in the Rfam seed consensus). Positions 1 to 126 are where RNAcentral draws them; the stem-loop stands on the strand after the Sm site in the same way as the central stem-loop before it. The U4 of that figure has one more G at the 3′ end than the 144-nt reference used here.

### U6 snRNA

The Rfam consensus for U6 (`RF00026`) has one helix, the first five pairs of the 5′ stem-loop, so the RNAcentral diagram of U6 is that helix followed by a single strand of 87 bases. The preset therefore follows the secondary structure of human U6 drawn in Fig. 4 of Didychuk, Butcher & Brow, *The life of U6 small nuclear RNA, from cradle to grave*, RNA 2018;24:437-460 ([doi:10.1261/rna.065136.117](https://doi.org/10.1261/rna.065136.117); [the figure](https://pmc.ncbi.nlm.nih.gov/articles/PMC5855946/figure/RNA065136DIDF4/)):

| Element | Positions | Pairs as printed in the figure |
| --- | --- | --- |
| 5′ stem-loop | 1 to 19 | 1–19, 2–18, 3–17, 4–16, 5–15, 7–14, 8–13; C6 bulged, loop 9 to 12 |
| Telestem | 24 to 34 with 85 to 95 | A30–U89; G·U: 26–93, 31–88, 33–86, 34–85; other: A24·G95, A27·A92, A28·A91, A29·G90; C25/C94 and U32/C87 face each other without a pair |
| Asymmetric bulge | 35 to 52 | unpaired; A83 and A84 are unpaired on the other strand |
| Internal stem-loop | 53 to 82 | 54–81, 55–80, 57–78, 58–77, 60–75, 62–72, 63–71, 64–70; other: A53·A82, A56·C79, G59·A76, C61·A73, G65·A69; U74 bulged, loop 66 to 68 |
| 3′ tail | 96 to 106 | unpaired |

What is and is not taken from that figure:

- The pairs are those of the figure, read from it base by base; the tests list them one by one. A Watson-Crick pair is a line, a G·U pair a filled dot (Bubble) or a green line (Letter), any other pair an open circle, as the figure marks them.
- The arrangement is that of the figure: the internal stem-loop stands on top of the telestem on one axis, the asymmetric bulge opens to their left, the 5′ stem-loop stands at the lower left and the 3′ tail runs to the right. The figure is an image, so the position of each base is laid out by this tool, on an even grid.
- The 3′ tail of the figure ends with one more U than the 106-nt reference sequence used here. Positions 1 to 106 are the same.
- The authors state that the structure of human U6 in the U6 snRNP has not been determined by experiment and that the figure is drawn after yeast U6. Human U6 has the 5′ stem-loop, the internal stem-loop and the 3′ tail; the telestem and the asymmetric bulge are the putative parts. Pairs can be removed or added by hand with `Edit pairs`.
- The figure also marks the modified nucleotides of human U6. They are not preset; type them into the sequence to show them.

A preset draws its reference sequence. A pasted sequence of the same length is written onto the same positions, so modified residues can be marked; a sequence of another length shows the reference with a notice, because the published diagram has no place for extra or missing bases.

| Published diagram (RNAcentral, R2DT) | Letter | Bubble |
| --- | --- | --- |
| ![Published secondary-structure diagram of human U1 snRNA](reference/rnacentral-URS000032B6B6-human-U1.svg) | ![Human U1 snRNA, Letter style](snrna-u1-letter.svg) | ![Human U1 snRNA, Bubble theme](snrna-u1-bubble.svg) |
| ![Published secondary-structure diagram of human U5 snRNA](reference/rnacentral-URS00006D109F-human-U5.svg) | ![Human U5 snRNA, Letter style](snrna-u5-letter.svg) | ![Human U5 snRNA, Bubble theme](snrna-u5-bubble.svg) |

Human U6 snRNA, Bubble and Letter styles (the published figure is linked in the U6 notes above):

| Bubble | Letter |
| --- | --- |
| ![Human U6 snRNA, Bubble theme](snrna-u6-bubble.svg) | ![Human U6 snRNA, Letter style](snrna-u6-letter.svg) |

For comparison, the RNAcentral diagram of the same sequence, with the 5′ stem-loop only:

![RNAcentral diagram of human U6 snRNA](reference/rnacentral-URS000035C796-human-U6.svg)

The other figures are in `docs/` (`snrna-u2-*`, `snrna-u4-*`, `snorna-u8-*`) next to their published diagrams in `docs/reference/`.

The Letter style draws every base exactly at its published place. In the Bubble theme paired bases never move, and unpaired bases are drawn off their published place only where the published diagram sets them closer together than circles allow (see "Bubble theme on the rRNA presets" below).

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

Names can be mixed with plain bases when the residues are separated by spaces, for example `G U U A A G A U m1G m2G C`. The taurine modifications of mitochondrial tRNAs are written `tm5U` and `tm5s2U`.

## Display Themes

Two figure styles are available. A new figure starts in `Bubble`.

- `Bubble`: one circle per nucleotide with the base letter inside, a thin backbone, a line for Watson-Crick pairs and a dot for G·U pairs. Modified positions are outlined in red and labelled outside the figure; anticodon positions 34-36 are blue. Turn on `Numbers on modified positions` to add the position number to each modification label.

- `Letter`: no circles. Each base is a plain letter, with clean pairing lines.

Position numbers follow one rule in every preset and both styles: nothing is numbered until a switch asks for it. `Position numbers` numbers every position of a tRNA and, on the rRNA, snRNA and snoRNA presets, position 1, every tenth position and the last one. `Numbers on modified positions` adds the number of each modified position. The display settings list only the controls that change the current figure: `Pair lines` needs a figure with pairs, `Numbers on modified positions` a figure with a modified residue (it is greyed out while `Position numbers` is on, which numbers them already), and `Base size` the Letter style, since a bubble sets the size of its own letter. The preset figures in this guide were exported with `Position numbers` on, the tRNA figures with `Numbers on modified positions` on.

![Yeast tRNA-Phe in the Bubble theme](trna-phe-bubble.svg)

The figure above is an unedited `Export SVG` of yeast tRNA-Phe (a public reference sequence) with its 14 known modifications. To reproduce it, paste this into the sequence box with the `tRNA Cloverleaf` preset and pick the `Bubble` theme:

```text
G C G G A U U U A m2G C U C A G D D G G G A G A G C m22G C C A G A Cm U Gm A A yW A psi m5C U G G A G m7G U C m5C U G U G m5U psi C G m1A U C C A C A G A A U U C G C A C C A
```

The cloverleaf follows the published diagram of the same tRNA (RNAcentral URS000011107D, GtRNAdb template; `docs/reference/rnacentral-URS000011107D-yeast-tRNA-Phe.svg`): the same 21 base pairs, acceptor arm up, D arm left, anticodon arm down, T arm right, round loops, and the variable loop between the anticodon and T arms. The tool draws the four arms at right angles, as in the classic cloverleaf, where the published diagram tilts the anticodon and T arms slightly.

A second example, `docs/trna-human-phe-bubble.svg`, is human cytosolic tRNA-Phe: the GtRNAdb gene tRNA-Phe-GAA-1 with CCA (76 nt) and the 17 modified positions MODOMICS lists for human tRNA-Phe. Its pairs are those of the published diagram of that gene (RNAcentral URS000029CCC5; `docs/reference/rnacentral-URS000029CCC5-human-tRNA-Phe.svg`). It can be pasted as one string of one-letter codes:

```text
GCCGAAAUALCUC"GDDGGGAGAGCRPPAGABU#AAWAPCUAAAG7DC?CUGGTPCG"UCCCGGGUUUCGGCACCA
```

![Human tRNA-Phe, Bubble theme](trna-human-phe-bubble.svg)

A string of one-letter codes is read one position per character: `?C` above is m5C followed by C. A sequence that is too long for a tRNA is not forced into the cloverleaf silently: the editor says how many bases have no place in it, and when the sequence is the reference of another preset (5S, 5.8S, an snRNA) it offers to switch to that preset.

In the Bubble theme, unpaired bases that would overlap are nudged apart for display only; stored coordinates and paired bases keep their template positions.

### Bubble theme on the rRNA presets

The 5S, 5.8S, 18S and 28S presets, and the snRNA and snoRNA presets, are the same published drawings in every theme. The Letter style draws them at a tighter size; the Bubble theme draws them larger, so that one circle per base fits. No helix is re-arranged between themes.

A published diagram is drawn for letters, which need less room than circles. In the Bubble theme:

- One backbone step is 32 px, and two circles are never closer than 5 px to each other. The circle size follows from that (radius 12.3 to 13.5 px, depending on the preset).
- Paired bases stand exactly where the published diagram puts them.
- An unpaired run (a bulge, a loop, a strand between two helices) keeps its published positions when its circles have room there. Most runs do.
- A crowded run, where a circle would stand closer than that to another, is drawn as one even arc from the paired base before it to the paired base after it: every base one step from the next, on the side of the helix where the published diagram has the run. A bulged base becomes the tip of an even triangle; a tight loop becomes a round one.
- The arc is not used where it would come too close to another part of the figure, where it would carry a base more than one and a half steps from its published place, or where it would take the room of a structure-pair mark (18S). Such a run keeps its published positions, and its circles are moved apart one by one for display.

| Preset | Runs drawn as even arcs | Bases in them |
| --- | --- | --- |
| U1, U2, U4, U5, U6, U8 | 6, 8, 6, 2, 2, 4 | 39, 33, 22, 9, 7, 19 |
| 18S | 79 of 284 unpaired runs | 263 of 1,869 |
| 28S with 5.8S | 196 of 668 unpaired runs | 430 of 5,227 |

The 5S and 5.8S presets have no crowded run that is redrawn; they get the wider spacing only. The Letter style is not affected: every base is at its published place. Entering or leaving Bubble on one of these presets redraws the figure at the other size, so manual drags are not carried across.

Pair markers follow the sequence: a line is a Watson-Crick pair, a filled dot is G·U, and an open circle is a template pair that is neither for the pasted sequence. The pairing itself comes from the published references named in the 5S and 5.8S notes and is not a structure prediction.

## Run locally

```bash
npm ci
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

The structure test covers tRNA template mapping, modification parsing, dot-bracket pairing, the Bubble theme geometry (no overlapping bubbles or labels on yeast tRNA-Phe), and the published sources of the figures: every base of the 5S, 5.8S, 18S, snRNA and snoRNA presets is checked against the position the published diagram gives it, in the text and Bubble sizes (in the Bubble size: every paired base and every run that is not redrawn at its published place; every redrawn run unpaired, evenly spaced, on the published side, and within one and a half steps of its published place; at least 5 px of air between any two circles), and the pairings of those presets and of yeast and human tRNA-Phe are checked against the published structures. For U1 and U4 the tests list the corrected pairs, and check that every base outside the corrected part is where the RNAcentral diagram in `docs/reference/` draws it; for U1 also that stem-loops 1 and 2 keep their published shape and that the junction keeps the published round loop. For 18S the tests read the two template files in `docs/reference/` and check every position and every pair against them, that the reference sequence differs from the template sequence at the two unpaired positions named above only, and that no two of the 1,869 bubbles overlap. They also check the 163 pairs of the three-dimensional structure: the list (in range, in order, none a template pair, each with a class), the central pseudoknot and the long-range helix by position and base, the counts by kind, and that with or without them every base, the canvas and the bubble size are the same. And how the pairs are shown: which are pair lines, which are partner strands and which carry symbols, that every drawn mark is within its length limit with no base on its line, that the 15 distant pairs form seven helices and 14 partner strands, that no partner copy overlaps a base or another copy in either style, and the shape and side of each Leontis-Westhof symbol. For 28S with 5.8S the tests read the two template files of the large subunit in the same way: every position and every pair, that the template sequence is the two reference sequences with no difference, the chain and chain number of every base, the 38 pairs between the chains, the six places where a part is drawn apart and that no other backbone step is long, that the notes at those places stand clear of every base and of each other in both styles, that no two of the 5,227 bubbles overlap, and that one chain entered alone is drawn as that chain. For each of the 22 human mitochondrial tRNAs it checks that every base is drawn at its published number, that no two bases overlap, and that the pairs drawn are those of tRNAdb and of the RNAcentral diagram, apart from the differences between the sources listed above. It also checks that the canvas depends on the figure only (the same sequence gives the same figure and canvas whatever was drawn before) and that the exported framing ignores zoom and pan. Every figure in `docs/` is converted to PDF: the test checks the page size, the cross-reference table, that each text element and each shape of the SVG is on the page, and that Ψ and raised digits are written as such.

## Export Figures

- The export is the whole figure, framed the same way every time. Zooming or panning the canvas does not change it.
- `PNG` for quick sharing; the background can be transparent.
- `SVG` for web pages, PowerPoint and further editing. Every base is its own text element.
- `PDF` for a vector file that prints and embeds anywhere.
- `AI` for Adobe Illustrator: the same vector drawing as the PDF, saved with the extension Illustrator opens directly. Each base and label is an editable text object in Arial, each circle and line a path.

PDF and AI are one page at one SVG unit per point. Their text is written in Arial and Arial Bold by name, without embedding the fonts, so that Illustrator opens the labels as editable text; Greek letters such as Ψ and the prime sign use the standard Symbol font. Embed the fonts when saving from Illustrator if a journal asks for embedded fonts. SVG and PNG keep the fonts of the editor.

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
