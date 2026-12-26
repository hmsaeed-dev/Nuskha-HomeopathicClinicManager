-- Medicines tab: links between symptoms, and from a medicine to its symptoms.
-- Reference data only. Patients, visits and prescriptions are not touched.

-- Kent's "See …" notes, where the symptom they name is certain.
CREATE TABLE ref.rubric_links (
  rubric_id INT NOT NULL CONSTRAINT FK_rubric_links_rubric FOREIGN KEY REFERENCES ref.rubrics(id),
  linked_rubric_id INT NOT NULL CONSTRAINT FK_rubric_links_linked FOREIGN KEY REFERENCES ref.rubrics(id),
  CONSTRAINT PK_rubric_links PRIMARY KEY (rubric_id, linked_rubric_id),
  CONSTRAINT CK_rubric_links_not_itself CHECK (rubric_id <> linked_rubric_id)
);
GO

-- How many medicines ref.rubric_remedies lists for the symptom. Stored because
-- lists show it for hundreds of symptoms at once and the book never changes.
-- Filled by `npm run db:books`; NULL until it is run again.
ALTER TABLE ref.rubrics
  ADD medicine_count SMALLINT NULL;
GO

-- From a medicine to the symptoms where Kent gives it his highest grade. Only
-- those rows are in the index, about one in thirteen.
CREATE NONCLUSTERED INDEX IX_rubric_remedies_strongest
  ON ref.rubric_remedies (remedy_id, rubric_id) WHERE grade = 3;
GO
