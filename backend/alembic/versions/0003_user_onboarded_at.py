"""onboarded_at on users (F12 onboarding)

Revision ID: 0003
Revises: 0002
Create Date: 2026-11-04 10:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

import app.db

revision: str = '0003'
down_revision: str | None = '0002'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('onboarded_at', app.db.UTCDateTime(), nullable=True))
    # Users who already studied have made their choice; don't onboard them again.
    op.execute("UPDATE users SET onboarded_at = created_at "
               "WHERE id IN (SELECT DISTINCT user_id FROM review_logs)")


def downgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('onboarded_at')
