import React from 'react';
import { toBookRuns } from '@/utils/materiaMedica';
import { markTerms, SearchTerm } from '@/utils/bookSearch';
import { MedicineLink } from './MedicineLink';
import { useMedicineReference } from './ReferenceContext';

/** Text with the words that were searched for picked out. */
export const MarkedText: React.FC<{ text: string; terms: readonly SearchTerm[] }> = ({
  text,
  terms,
}) => (
  <>
    {markTerms(text, terms).map((run, index) =>
      run.isMatch ? (
        <mark
          key={index}
          className="rounded-sm bg-reaction-stable-container text-content-primary box-decoration-clone"
        >
          {run.text}
        </mark>
      ) : (
        <React.Fragment key={index}>{run.text}</React.Fragment>
      )
    )}
  </>
);

interface BookTextProps {
  body: string;
  terms?: readonly SearchTerm[];
  /** In a Relationship section every emphasised name is a medicine. */
  isRelationship?: boolean;
}

/** Boericke's text, with his emphasis and with the medicines he names as links. */
export const BookText: React.FC<BookTextProps> = ({ body, terms = [], isRelationship = false }) => {
  const { findMedicine } = useMedicineReference();
  return (
    <>
      {toBookRuns(body, findMedicine, isRelationship).map((run, index) => {
        if (run.code) {
          return (
            <React.Fragment key={index}>
              <MedicineLink
                code={run.code}
                className="inline font-semibold text-brand-primary underline decoration-dotted decoration-1 underline-offset-[3px] hover:decoration-solid cursor-pointer rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {run.text}
              </MedicineLink>
              {/* Joins the comma or semicolon that follows, so it never starts a line. */}
              {'\u2060'}
            </React.Fragment>
          );
        }
        const text = <MarkedText text={run.text} terms={terms} />;
        return run.isKey ? (
          <strong key={index} className="font-semibold text-brand-primary">
            {text}
          </strong>
        ) : (
          <React.Fragment key={index}>{text}</React.Fragment>
        );
      })}
    </>
  );
};
