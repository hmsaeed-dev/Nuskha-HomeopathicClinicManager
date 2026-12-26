# The books behind the Medicines tab

The Medicines tab is a read-only reference. It does not know which patient is open and never writes
to a visit. The only things it shares with OPD are the list of medicine names (`ref.remedies`) and
how often each has been prescribed.

| Book | Gives | Tables |
| --- | --- | --- |
| Boericke, *Materia Medica* | A page about each of 688 medicines | `ref.materia_medica_sections` |
| Kent, *Repertory* | 65,592 symptoms, the medicines for each, and "See" notes as links | `ref.rubrics`, `ref.rubric_remedies`, `ref.rubric_links` |

Kent grades each medicine for a symptom: 3 is strongest, 1 is mildest.

## Loading the text

The text is not in this repository. It comes from homeoint.org (Médi-T), which holds a copyright
notice on its edition. Ask for their permission before giving the text to other clinics.

```
npm run books:fetch   # save the source pages in reference-data/ (slow on purpose; resumes)
npm run books:parse   # turn them into boericke.json and kent.json, with review.json
npm run db:migrate    # add the empty tables
npm run db:books      # fill them; safe to run again
```

`db:books` replaces the book tables in one transaction, so a failure changes nothing. It does not
touch patients, visits or prescriptions. Until it has run, the tab lists medicine names and says the
text has not been loaded. The load prints a line per table. On a computer short of memory it can
take several minutes; restart Nuskha afterwards, since a running copy keeps the old text.

## Searching

Nuskha reads Boericke's text and Kent's symptoms once and keeps them in memory
(`src/services/books.ts`), so a search takes a few milliseconds and does not wait for SQL Server.
The medicines of a symptom are still read from the database.

`src/utils/bookSearch.ts` lets everyday words find the books' older ones, such as "insomnia" for
"sleeplessness". The tab says which words it added. Add a pair there only if both words mean the
same thing.

## What the parser tidies

`scripts/books/parse.ts` changes how the text is set, not what it says: spacing, dashes, joined
letters (æ to ae) and one spelling for each section title. Two scanning mistakes in Boericke are
listed there as corrections. In Kent it puts back 21 lost indents, which had left 111 symptoms under
the wrong heading.

The Windows installer does not carry the text or this loader. An installed copy shows it only if it
uses a database where `db:books` has been run.

## What still needs a homoeopath's eye

`reference-data/review.json` lists what the parser was unsure about:

- abbreviations in Kent that match no known medicine; these are left out, never guessed
- abbreviations matched to a close variant of a name, such as *Mercurius Vivus* and *Solubilis*
- headings restored from the top of a page because the source page lacked them
- page headings that differ from the symptom the parser had reached
- symptoms that appear twice under one heading; both are kept
- "See" notes with no certain target; these show as plain text, not as links

Medicines that only Kent mentions show a name but no description, and OPD does not suggest them.
