-- Medicines tab: Boericke's Materia Medica and Kent's Repertory
-- Structure only. The book text is loaded on each computer with
-- `npm run db:books` and is not part of this repository (see docs/BOOKS.md).
-- Everything here is reference data, separate from patient records.

ALTER TABLE ref.remedies
  ADD common_name NVARCHAR(400) NULL;
GO

INSERT INTO ref.sources (code, title, author, origin_url)
VALUES (N'kent', N'Repertory of the Homoeopathic Materia Medica', N'James Tyler Kent', N'http://homeoint.org/books/kentrep/index.htm');
GO

-- Boericke: one remedy has many sections (Introduction, Mind, Head ... Dose).
CREATE TABLE ref.materia_medica_sections (
  remedy_id INT NOT NULL CONSTRAINT FK_mm_sections_remedy FOREIGN KEY REFERENCES ref.remedies(id),
  sort_order INT NOT NULL,
  title NVARCHAR(80) NOT NULL,
  body NVARCHAR(MAX) NOT NULL,
  CONSTRAINT PK_materia_medica_sections PRIMARY KEY (remedy_id, sort_order)
);
GO

-- Kent: a symptom points to the wider symptom it belongs to.
CREATE TABLE ref.rubrics (
  id INT NOT NULL CONSTRAINT PK_rubrics PRIMARY KEY, -- follows the order of the book
  parent_id INT NULL CONSTRAINT FK_rubrics_parent FOREIGN KEY REFERENCES ref.rubrics(id),
  chapter NVARCHAR(60) NOT NULL,
  name NVARCHAR(400) NOT NULL,
  path NVARCHAR(1000) NOT NULL, -- chapter and all wider symptoms, for searching
  see_also NVARCHAR(400) NULL,
  page INT NOT NULL
);

CREATE NONCLUSTERED INDEX IX_rubrics_parent
  ON ref.rubrics (parent_id, chapter, id);
GO

-- Many symptoms to many remedies, with Kent's grade: 3 strongest, 1 mildest.
CREATE TABLE ref.rubric_remedies (
  rubric_id INT NOT NULL CONSTRAINT FK_rubric_remedies_rubric FOREIGN KEY REFERENCES ref.rubrics(id),
  remedy_id INT NOT NULL CONSTRAINT FK_rubric_remedies_remedy FOREIGN KEY REFERENCES ref.remedies(id),
  grade TINYINT NOT NULL CONSTRAINT CK_rubric_remedies_grade CHECK (grade BETWEEN 1 AND 3),
  CONSTRAINT PK_rubric_remedies PRIMARY KEY (rubric_id, remedy_id)
);
GO
