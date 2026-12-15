"""Add preferred_language column to users table

Revision ID: 0003_user_language
Revises: 0002_one_patient_one_id
Create Date: 2026-12-14
"""
from alembic import op
import sqlalchemy as sa

revision = "0003_user_language"
down_revision = "0002_one_patient_one_id"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "users" in inspector.get_table_names():
        cols = [c["name"] for c in inspector.get_columns("users")]
        if "preferred_language" not in cols:
            with op.batch_alter_table("users") as batch_op:
                batch_op.add_column(
                    sa.Column("preferred_language", sa.String(8), nullable=False, server_default="en")
                )


def downgrade() -> None:
    pass
