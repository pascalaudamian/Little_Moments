-- =============================================================================
-- Migration 028: STORYNORA Interactive PDF Book Studio Drafts (pdf_book_drafts)
-- Stores per-album PDF book customization drafts: cover photo selection,
-- focal cover crop coordinates, page order, per-page title/caption overrides,
-- dedication message, template & print layout settings.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.pdf_book_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL
    CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id TEXT NOT NULL,
  draft_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_pdf_book_drafts_resource
  ON public.pdf_book_drafts (resource_type, resource_id);

DROP TRIGGER IF EXISTS trg_pdf_book_drafts_updated_at ON public.pdf_book_drafts;
CREATE TRIGGER trg_pdf_book_drafts_updated_at
  BEFORE UPDATE ON public.pdf_book_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.pdf_book_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pdf_book_drafts_service_only" ON public.pdf_book_drafts;
CREATE POLICY "pdf_book_drafts_service_only"
  ON public.pdf_book_drafts
  FOR ALL
  USING (false)
  WITH CHECK (false);
