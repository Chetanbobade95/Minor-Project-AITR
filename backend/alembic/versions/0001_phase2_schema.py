"""Phase 2 full platform schema (SQLite & PostgreSQL compatible)

Revision ID: 0001_phase2_schema
Revises:
Create Date: 2026-12-14
"""
from alembic import op
import sqlalchemy as sa

from app.database import Base

revision = "0001_phase2_schema"
down_revision = None
branch_labels = None
depends_on = None


def _has_column(inspector, table_name: str, col_name: str) -> bool:
    return any(c["name"] == col_name for c in inspector.get_columns(table_name))


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    # Create all missing tables from SQLAlchemy metadata
    Base.metadata.create_all(bind=bind)

    # Safely add Phase 2 columns to pre-existing SQLite tables if upgrading an existing DB
    if "patients" in existing_tables:
        if not _has_column(inspector, "patients", "user_id"):
            with op.batch_alter_table("patients") as batch_op:
                batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
                batch_op.create_index("ix_patients_user_id", ["user_id"], unique=False)

    if "predictions" in existing_tables:
        cols_to_add = []
        if not _has_column(inspector, "predictions", "user_id"):
            cols_to_add.append(("user_id", sa.Column("user_id", sa.Integer(), nullable=True)))
        if not _has_column(inspector, "predictions", "health_record_id"):
            cols_to_add.append(("health_record_id", sa.Column("health_record_id", sa.Integer(), nullable=True)))
        if not _has_column(inspector, "predictions", "model_version"):
            cols_to_add.append(("model_version", sa.Column("model_version", sa.String(length=64), nullable=True)))
        if not _has_column(inspector, "predictions", "disclaimer"):
            cols_to_add.append(("disclaimer", sa.Column("disclaimer", sa.Text(), nullable=True)))
        if cols_to_add:
            with op.batch_alter_table("predictions") as batch_op:
                for _, col in cols_to_add:
                    batch_op.add_column(col)


def downgrade() -> None:
    pass
