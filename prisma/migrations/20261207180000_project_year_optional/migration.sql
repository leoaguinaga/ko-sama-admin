-- El año de obra deja de ser obligatorio (la data real no siempre lo trae).
ALTER TABLE "Project" ALTER COLUMN "year" DROP NOT NULL;
