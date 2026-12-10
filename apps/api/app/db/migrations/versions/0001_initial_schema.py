"""Initial P0 schema (database-schema.md §9) with documented contract alignments.

Deviations from the starter DDL, all recorded in apps/api/README.md:
- findings.source_type/severity/status accept the API enums (api-specification.md §4.6–4.9).
- findings use typed nullable FKs (document_id, invoice_id, credit_note_id) instead of the
  polymorphic subject_id, as §9.6 recommends.
- documents.analysis_run_id doubles as the public upload_id (synchronous MVP).
- payment_allocations.allocation_method adds 'source_document' (payment printed on the invoice).
- review_actions stores prior/new status and accepts the API action names.

Revision ID: 0001
Revises:
"""
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

UPGRADE = r"""
create extension if not exists pgcrypto;
create schema if not exists app;

create or replace function app.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create table app.firms (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    status text not null default 'active' check (status in ('active','suspended','closed')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table app.users (
    id uuid primary key default gen_random_uuid(),
    auth_user_id uuid unique,
    email text not null,
    display_name text,
    created_at timestamptz not null default now()
);

create table app.firm_memberships (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id) on delete cascade,
    user_id uuid not null references app.users(id) on delete cascade,
    role text not null check (role in ('owner','admin','accountant','analyst','viewer')),
    status text not null default 'active' check (status in ('invited','active','suspended','revoked')),
    joined_at timestamptz,
    created_at timestamptz not null default now(),
    unique (firm_id, user_id)
);
create index idx_memberships_user on app.firm_memberships(user_id);

create table app.businesses (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    legal_name text not null,
    display_name text,
    tax_identifier text,
    industry text,
    external_reference text,
    currency_code char(3) not null default 'PKR',
    status text not null default 'active' check (status in ('active','archived')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (firm_id, id)
);
create index idx_businesses_firm on app.businesses(firm_id);

create table app.analysis_runs (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    initiated_by uuid references app.users(id),
    status text not null default 'queued' check (status in (
        'queued','running','completed','completed_with_warnings','failed','needs_review')),
    pipeline_version text not null,
    extraction_version text,
    normalization_version text,
    rule_set_version text,
    feature_schema_version text,
    knowledge_base_version text,
    source_label text,
    error_summary text,
    warnings jsonb not null default '[]'::jsonb,
    started_at timestamptz,
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id)
);
create index idx_analysis_runs_business_created on app.analysis_runs(firm_id, business_id, created_at desc);

create table app.documents (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    analysis_run_id uuid references app.analysis_runs(id),
    uploaded_by uuid references app.users(id),
    storage_bucket text not null,
    storage_path text not null unique,
    original_filename text not null,
    mime_type text not null,
    file_extension text,
    file_size_bytes bigint not null check (file_size_bytes > 0),
    sha256 char(64) not null,
    document_type text not null default 'unknown' check (document_type in (
        'invoice','credit_note','payment_record','spreadsheet','archive','unknown')),
    processing_status text not null default 'uploaded' check (processing_status in (
        'uploaded','validated','processing','completed','failed','needs_review')),
    page_count integer check (page_count is null or page_count >= 0),
    metadata jsonb not null default '{}'::jsonb,
    uploaded_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id)
);
create index idx_documents_business_uploaded on app.documents(firm_id, business_id, uploaded_at desc);
create index idx_documents_sha256 on app.documents(firm_id, business_id, sha256);
create index idx_documents_run on app.documents(analysis_run_id);

create table app.analysis_documents (
    analysis_run_id uuid not null references app.analysis_runs(id) on delete cascade,
    document_id uuid not null references app.documents(id),
    created_at timestamptz not null default now(),
    primary key (analysis_run_id, document_id)
);

create table app.invoices (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid not null references app.documents(id),
    analysis_run_id uuid references app.analysis_runs(id),
    invoice_number text,
    reference text,
    supplier_name text,
    supplier_identifier text,
    customer_name text,
    customer_identifier text,
    issue_date date,
    due_date date,
    currency_code char(3) not null,
    subtotal numeric(18,2),
    discount_total numeric(18,2),
    taxable_total numeric(18,2),
    tax_total numeric(18,2),
    other_charges_total numeric(18,2),
    total numeric(18,2),
    amount_paid_reported numeric(18,2),
    outstanding_reported numeric(18,2),
    source_row integer,
    source_sheet text,
    status text not null default 'needs_review' check (status in ('draft','validated','needs_review','void')),
    raw_extraction jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id),
    check (subtotal is null or subtotal >= 0),
    check (tax_total is null or tax_total >= 0),
    check (total is null or total >= 0)
);
create index idx_invoices_business_date on app.invoices(firm_id, business_id, issue_date desc);
create index idx_invoices_number on app.invoices(firm_id, business_id, invoice_number);
create index idx_invoices_document on app.invoices(document_id);
create index idx_invoices_run on app.invoices(analysis_run_id);

create table app.invoice_items (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    invoice_id uuid not null references app.invoices(id) on delete cascade,
    line_number integer not null check (line_number > 0),
    description text,
    product_code text,
    quantity numeric(18,4),
    unit_of_measure text,
    unit_price numeric(18,4),
    discount_amount numeric(18,2),
    taxable_amount numeric(18,2),
    tax_rate numeric(9,4),
    tax_amount numeric(18,2),
    line_total numeric(18,2),
    source_page integer,
    source_row integer,
    created_at timestamptz not null default now(),
    unique (invoice_id, line_number)
);
create index idx_invoice_items_invoice on app.invoice_items(invoice_id);

create table app.credit_notes (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid not null references app.documents(id),
    analysis_run_id uuid references app.analysis_runs(id),
    related_invoice_id uuid references app.invoices(id),
    related_invoice_reference text,
    credit_note_number text,
    supplier_name text,
    customer_name text,
    issue_date date,
    currency_code char(3) not null,
    subtotal numeric(18,2),
    tax_total numeric(18,2),
    total numeric(18,2),
    reason text,
    linkage_status text not null default 'unresolved'
        check (linkage_status in ('linked','unresolved','not_applicable','needs_review')),
    status text not null default 'needs_review',
    raw_extraction jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id)
);
create index idx_credit_notes_run on app.credit_notes(analysis_run_id);
create index idx_credit_notes_invoice on app.credit_notes(related_invoice_id);

create table app.payments (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid references app.documents(id),
    external_reference text,
    payment_date date,
    currency_code char(3) not null,
    amount numeric(18,2) not null check (amount > 0),
    payment_method text,
    counterparty text,
    status text not null default 'unmatched'
        check (status in ('unmatched','partially_allocated','allocated','needs_review')),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id)
);

create table app.payment_allocations (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    payment_id uuid not null references app.payments(id),
    invoice_id uuid not null references app.invoices(id),
    allocated_amount numeric(18,2) not null check (allocated_amount > 0),
    allocation_date date,
    allocation_method text not null default 'manual'
        check (allocation_method in ('manual','reference_match','system_suggested','source_document')),
    created_at timestamptz not null default now()
);
create index idx_payment_allocations_invoice on app.payment_allocations(invoice_id);
create index idx_payment_allocations_payment on app.payment_allocations(payment_id);

create table app.rules (
    id uuid primary key default gen_random_uuid(),
    rule_code text not null unique,
    category text not null,
    name text not null,
    description text,
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

create table app.rule_versions (
    id uuid primary key default gen_random_uuid(),
    rule_id uuid not null references app.rules(id),
    version text not null,
    configuration jsonb not null default '{}'::jsonb,
    implementation_ref text not null,
    effective_from timestamptz not null default now(),
    effective_to timestamptz,
    created_at timestamptz not null default now(),
    unique (rule_id, version)
);

create table app.model_runs (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    analysis_run_id uuid not null references app.analysis_runs(id),
    model_name text not null,
    model_version text not null,
    artifact_uri text,
    feature_schema_version text not null,
    training_dataset_version text,
    threshold numeric,
    score_type text not null,
    score_direction text not null check (score_direction in ('higher_is_more_anomalous','lower_is_more_anomalous')),
    parameters jsonb not null default '{}'::jsonb,
    metrics jsonb not null default '{}'::jsonb,
    run_metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create table app.findings (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    analysis_run_id uuid not null references app.analysis_runs(id),
    source_type text not null check (source_type in (
        'deterministic_rule','unsupervised_model','supervised_model',
        'verified_regulatory_rule','human_review')),
    category text not null check (category in (
        'data_quality','arithmetic_mismatch','payment_reconciliation','credit_note_reconciliation',
        'duplicate_candidate','date_or_reference_issue','statistical_anomaly','regulatory_finding')),
    severity text not null check (severity in ('low','medium','high')),
    status text not null default 'needs_review'
        check (status in ('needs_review','reviewed','accepted','dismissed','resolved')),
    title text not null,
    summary text,
    rule_version_id uuid references app.rule_versions(id),
    model_run_id uuid references app.model_runs(id),
    document_id uuid references app.documents(id),
    invoice_id uuid references app.invoices(id),
    credit_note_id uuid references app.credit_notes(id),
    currency_code char(3),
    expected_value numeric(18,2),
    observed_value numeric(18,2),
    difference numeric(18,2),
    fingerprint text,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id),
    unique (analysis_run_id, fingerprint)
);
create index idx_findings_analysis on app.findings(firm_id, analysis_run_id, created_at);
create index idx_findings_business_status on app.findings(firm_id, business_id, status, severity);
create index idx_findings_category on app.findings(firm_id, category, created_at desc);

create table app.finding_evidence (
    id uuid primary key default gen_random_uuid(),
    finding_id uuid not null references app.findings(id) on delete cascade,
    document_id uuid references app.documents(id),
    evidence_type text not null,
    field_name text,
    source_page integer,
    source_sheet text,
    source_row integer,
    source_text text,
    evidence_payload jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
create index idx_finding_evidence_finding on app.finding_evidence(finding_id);

create table app.reports (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    analysis_run_id uuid not null unique references app.analysis_runs(id),
    status text not null default 'generated' check (status in ('generating','generated','failed')),
    title text not null,
    summary jsonb not null default '{}'::jsonb,
    storage_bucket text,
    storage_path text,
    generated_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id) references app.businesses(firm_id, id)
);
create index idx_reports_business_generated on app.reports(firm_id, business_id, generated_at desc);

create table app.review_actions (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    finding_id uuid not null references app.findings(id),
    reviewer_id uuid references app.users(id),
    action text not null check (action in (
        'mark_reviewed','accept','dismiss','resolve','reopen','comment')),
    prior_status text not null,
    new_status text not null,
    reason text,
    note text,
    created_at timestamptz not null default now()
);
create index idx_review_actions_finding on app.review_actions(finding_id, created_at desc);

-- review history is append-only
create or replace function app.forbid_mutation() returns trigger language plpgsql as $$
begin raise exception 'review_actions is append-only'; end; $$;
create trigger review_actions_append_only before update or delete on app.review_actions
    for each row execute function app.forbid_mutation();

create trigger trg_firms_updated before update on app.firms for each row execute function app.set_updated_at();
create trigger trg_businesses_updated before update on app.businesses for each row execute function app.set_updated_at();
create trigger trg_invoices_updated before update on app.invoices for each row execute function app.set_updated_at();
create trigger trg_credit_notes_updated before update on app.credit_notes for each row execute function app.set_updated_at();
create trigger trg_findings_updated before update on app.findings for each row execute function app.set_updated_at();

-- RLS: defense in depth. The API connects as the owner role and enforces tenancy in code;
-- browser roles get read-only access to their own firm's rows and no writes.
create or replace function app.is_firm_member(target uuid) returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
    select exists (
        select 1 from app.firm_memberships m join app.users u on u.id = m.user_id
        where m.firm_id = target and m.status = 'active' and u.auth_user_id = auth.uid());
$$;

do $$
declare t text;
begin
  foreach t in array array['firms','users','firm_memberships','businesses','analysis_runs',
      'documents','analysis_documents','invoices','invoice_items','credit_notes','payments',
      'payment_allocations','rules','rule_versions','model_runs','findings','finding_evidence',
      'reports','review_actions'] loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
  foreach t in array array['businesses','analysis_runs','documents','invoices','invoice_items',
      'credit_notes','payments','payment_allocations','model_runs','findings','reports',
      'review_actions','firm_memberships'] loop
    execute format('create policy member_read on app.%I for select to authenticated using (app.is_firm_member(firm_id))', t);
  end loop;
end $$;
create policy member_read on app.firms for select to authenticated using (app.is_firm_member(id));
create policy self_read on app.users for select to authenticated using (auth_user_id = auth.uid());
create policy catalog_read on app.rules for select to authenticated using (true);
create policy catalog_read on app.rule_versions for select to authenticated using (true);

revoke all on schema app from anon;
grant usage on schema app to authenticated;
grant select on all tables in schema app to authenticated;
"""

DOWNGRADE = "drop schema if exists app cascade;"


def upgrade():
    op.execute(UPGRADE)


def downgrade():
    op.execute(DOWNGRADE)
