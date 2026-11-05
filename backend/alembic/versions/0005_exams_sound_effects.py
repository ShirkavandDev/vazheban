"""exams + exam_items (self-tests), users.sound_effects

Revision ID: 0005
Revises: 0004
Create Date: 2026-11-05 12:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

import app.db

revision: str = '0005'
down_revision: str | None = '0004'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('sound_effects', sa.Boolean(), nullable=False,
                                      server_default=sa.true()))
    op.create_table(
        'exams',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('scope', sa.String(length=16), nullable=False),
        sa.Column('mode', sa.String(length=16), nullable=False),
        sa.Column('total', sa.Integer(), nullable=False),
        sa.Column('correct', sa.Integer(), nullable=False),
        sa.Column('created_at', app.db.UTCDateTime(), nullable=False),
        sa.Column('finished_at', app.db.UTCDateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_exams_user_id', 'exams', ['user_id'])
    op.create_table(
        'exam_items',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('exam_id', sa.Integer(), nullable=False),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.Column('word_id', sa.Integer(), nullable=False),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('prompt', sa.JSON(), nullable=False),
        sa.Column('options', sa.JSON(), nullable=True),
        sa.Column('answer', sa.String(length=64), nullable=False),
        sa.Column('given', sa.String(length=64), nullable=True),
        sa.Column('correct', sa.Boolean(), nullable=True),
        sa.Column('typo', sa.Boolean(), nullable=False),
        sa.Column('elapsed_ms', sa.Integer(), nullable=True),
        sa.Column('answered_at', app.db.UTCDateTime(), nullable=True),
        sa.ForeignKeyConstraint(['exam_id'], ['exams.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['word_id'], ['words.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_exam_items_exam_id', 'exam_items', ['exam_id'])


def downgrade() -> None:
    op.drop_index('ix_exam_items_exam_id', table_name='exam_items')
    op.drop_table('exam_items')
    op.drop_index('ix_exams_user_id', table_name='exams')
    op.drop_table('exams')
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('sound_effects')
