"""study source on users; card state after each review on review_logs

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-03 23:40:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0002'
down_revision: str | None = '0001'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('study_bank', sa.String(length=16), nullable=False,
                                      server_default='auto'))
        batch_op.add_column(sa.Column('study_lesson', sa.Integer(), nullable=True))

    with op.batch_alter_table('review_logs', schema=None) as batch_op:
        batch_op.add_column(sa.Column('stability', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('difficulty', sa.Float(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('review_logs', schema=None) as batch_op:
        batch_op.drop_column('difficulty')
        batch_op.drop_column('stability')

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('study_lesson')
        batch_op.drop_column('study_bank')
