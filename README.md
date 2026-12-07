# Snapshot

**The original. The copy. The evidence. The record.**

Two static pages. No account, no server, no upload: the hashing runs in the reader's own browser.

| Path | What it is |
|---|---|
| `index.html` | The tour. Four document packets are planted in the page; pick one and it is walked through sealing, the return, the comparison, what follows from a difference, which correction to take, the sheet and the card. |
| `check.html` | The tool. Seal a packet, compare a received folder against it, locate a paragraph by its exact bytes, print the sheet. |

Open `check.html` from an `https://` origin or from `localhost`. It uses the browser's own SHA-256,
which exists only in a secure context; opening the file from disk is not supported.

## What a matching packet establishes

- which files were in the set, their exact byte lengths and their SHA-256 digests;
- one value covering the list as a whole, so two people can compare references without comparing files;
- that the folder in front of you is byte for byte the folder that was sealed, file by file.

The tour also shows the two reductions a difference feeds, on the sample only: DIFFOPS reduces two
states to their differences, DERVOPS reduces that difference and a stated rule set to what follows,
DECIOPS reduces the open corrections and a stated cost model to one selection. The rule set and the
cost model are written out on the page so the chain can be read end to end.

## What it does not establish

A matching hash establishes byte identity, not factual truth. It does not establish authorship, who
sealed a packet, when it was actually sealed, or that the set was complete when it was sealed. It
says nothing about any file that was not sealed into the set.

## Limits

PDF, Word and other non-text files are sealed and verified but not searched. Locate stops at 40 hits
per file and says so. Files are recorded in a fixed order; the order they arrived in is not recorded.
Nothing is stored between visits. The pages make no network requests at all.

## This repository

No licence is granted for this repository. The checker page is a modified copy of a page previously
published from another repository under the Apache License 2.0; that grant, for copies already
distributed, is unaffected by this notice.

The backend is not here. There is no API, no build step and nothing to install.
