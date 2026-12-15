"""Enforce one-to-one User-to-Patient relationship and add address/profile_completed

Revision ID: 0002_one_patient_one_id
Revises: 0001_phase2_schema
Create Date: 2026-12-14
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_one_patient_one_id"
down_revision = "0001_phase2_schema"
branch_labels = None
depends_on = None


def _has_column(inspector, table_name: str, col_name: str) -> bool:
    return any(c["name"] == col_name for c in inspector.get_columns(table_name))


def _has_unique_index(inspector, table_name: str, index_name: str) -> bool:
    return any(ix["name"] == index_name for ix in inspector.get_indexes(table_name))


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if "patients" in inspector.get_table_names():
        # Safely handle any pre-existing duplicate user_id links without deleting medical data
        dupes = bind.execute(
            sa.text(
                "SELECT user_id FROM patients WHERE user_id IS NOT NULL "
                "GROUP BY user_id HAVING COUNT(*) > 1"
            )
        ).fetchall()
        for (uid,) in dupes:
            rows = bind.execute(
                sa.text(
                    "SELECT id FROM patients WHERE user_id = :uid ORDER BY registered_at ASC, id ASC"
                ),
                {"uid": uid},
            ).fetchall()
            # Keep the oldest permanent Patient ID linked to uid; unlink duplicates safely
            for (extra_pid,) in rows[1:]:
                bind.execute(
                    sa.text("UPDATE patients SET user_id = NULL WHERE id = :pid"),
                    {"pid": extra_pid},
                )

        cols_to_add = []
        if not _has_column(inspector, "patients", "address"):
            cols_to_add.append(sa.Column("address", sa.Text(), nullable=True, server_default=""))
        if not _has_column(inspector, "patients", "profile_completed"):
            cols_to_add.append(
                sa.Column("profile_completed", sa.Boolean(), nullable=False, server_default=sa.text("0"))
            )

        with op.batch_alter_table("patients") as batch_op:
            for col in cols_to_add:
                batch_op.add_column(col)

        # Refresh inspector and create unique index on patients(user_id)
        inspector = sa.inspect(bind)
        if _has_unique_index(inspector, "patients", "ix_patients_user_id"):
            with op.batch_alter_table("patients") as batch_op:
                batch_op.drop_index("ix_patients_user_id")
        if not _has_unique_index(inspector, "patients", "uq_patients_user_id"):
            with op.batch_alter_table("patients") as batch_op:
                batch_op.create_index("uq_patients_user_id", ["user_id"], unique=True)


def downgrade() -> None:
    pass
