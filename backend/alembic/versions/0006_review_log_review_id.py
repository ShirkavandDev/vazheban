"""review_id on review_logs (idempotent reviews)

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-30 12:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0006'
down_revision: str | None = '0005'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Plain ADD COLUMN + index: no table rebuild, so it is quick on a large log.
    op.add_column('review_logs', sa.Column('review_id', sa.String(length=36), nullable=True))
    op.create_index('uq_review_logs_user_review_id', 'review_logs', ['user_id', 'review_id'],
                    unique=True)


def downgrade() -> None:
    op.drop_index('uq_review_logs_user_review_id', table_name='review_logs')
    op.drop_column('review_logs', 'review_id')
