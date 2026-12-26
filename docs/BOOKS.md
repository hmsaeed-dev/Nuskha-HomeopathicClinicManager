# The books behind the Medicines tab

The Medicines tab is a read-only reference. It does not know which patient is open and never writes
to a visit. The only thing it shares with OPD is the list of medicine names (`ref.remedies`).

| Book | Gives | Tables |
| --- | --- | --- |
| Boericke, *Materia Medica* | A page about each of 688 medicines | `ref.materia_medica_sections` |
| Kent, *Repertory* | 65,593 symptoms and the medicines for each | `ref.rubrics`, `ref.rubric_remedies` |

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
text has not been loaded.

The Windows installer does not carry the text or this loader. An installed copy shows it only if it
uses a database where `db:books` has been run.

## What still needs a homoeopath's eye

`reference-data/review.json` lists what the parser was unsure about:

- abbreviations in Kent that match no known medicine; these are left out, never guessed
- abbreviations matched to a close variant of a name, such as *Mercurius Vivus* and *Solubilis*
- headings restored from the top of a page because the source page lacked them
- page headings that differ from the symptom the parser had reached

Medicines that only Kent mentions show a name but no description, and OPD does not suggest them.
