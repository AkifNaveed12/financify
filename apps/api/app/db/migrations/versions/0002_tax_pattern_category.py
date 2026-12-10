"""Add the tax_pattern finding category (input vs output tax checks).

Revision ID: 0002
Revises: 0001
"""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

OLD = ("'data_quality','arithmetic_mismatch','payment_reconciliation',"
       "'credit_note_reconciliation','duplicate_candidate','date_or_reference_issue',"
       "'statistical_anomaly','regulatory_finding'")


def upgrade() -> None:
    op.execute("alter table app.findings drop constraint findings_category_check")
    op.execute(f"alter table app.findings add constraint findings_category_check "
               f"check (category in ({OLD},'tax_pattern'))")


def downgrade() -> None:
    op.execute("delete from app.findings where category = 'tax_pattern'")
    op.execute("alter table app.findings drop constraint findings_category_check")
    op.execute(f"alter table app.findings add constraint findings_category_check "
               f"check (category in ({OLD}))")
