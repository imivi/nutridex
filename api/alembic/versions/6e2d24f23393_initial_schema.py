"""initial_schema

Revision ID: 6e2d24f23393
Revises: 
Create Date: 2026-10-27 18:35:37.906124

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '6e2d24f23393'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


"""initial_schema

Revision ID: 6e2d24f23393
Revises: 
Create Date: 2026-10-27 18:35:37.906124

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '6e2d24f23393'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema to initial baseline."""
    bind = op.get_bind()
    insp = sa.inspect(bind)
    existing_tables = insp.get_table_names()

    # 1. user table
    if 'user' not in existing_tables:
        op.create_table(
            'user',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('username', sa.String(), nullable=False, unique=True),
            sa.Column('password_hash', sa.String(), nullable=False),
            sa.Column('is_admin', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('modified_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
        )

    # 2. food table
    if 'food' not in existing_tables:
        op.create_table(
            'food',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('description', sa.String(), nullable=False),
            sa.Column('calories_100g', sa.Float(), nullable=False),
            sa.Column('carbs_100g', sa.Float(), nullable=False),
            sa.Column('protein_100g', sa.Float(), nullable=False),
            sa.Column('fats_100g', sa.Float(), nullable=False),
            sa.Column('fiber_100g', sa.Float(), nullable=False),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('modified_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=True),
        )

    # 3. logged_foods table
    if 'logged_foods' not in existing_tables:
        op.create_table(
            'logged_foods',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('day', sa.String(), nullable=False),
            sa.Column('raw_text', sa.String(), nullable=False),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('modified_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
            sa.UniqueConstraint('user_id', 'day', name='uq_logged_foods_user_day'),
        )

    # 4. logged_food table
    if 'logged_food' not in existing_tables:
        op.create_table(
            'logged_food',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('day', sa.String(), nullable=False),
            sa.Column('food_id', sa.Integer(), sa.ForeignKey('food.id', ondelete='SET NULL'), nullable=True),
            sa.Column('raw_description', sa.String(), nullable=True),
            sa.Column('grams', sa.Float(), nullable=False),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        )

    # 5. weight table
    if 'weight' not in existing_tables:
        op.create_table(
            'weight',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('day', sa.String(), nullable=False),
            sa.Column('weight_kg', sa.Float(), nullable=False),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        )

    # 6. target table
    if 'target' not in existing_tables:
        op.create_table(
            'target',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('calories', sa.Float(), nullable=True),
            sa.Column('protein', sa.Float(), nullable=True),
            sa.Column('carbs', sa.Float(), nullable=True),
            sa.Column('fats', sa.Float(), nullable=True),
            sa.Column('fiber', sa.Float(), nullable=True),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('modified_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False, unique=True),
        )

    # 7. session table
    if 'session' not in existing_tables:
        op.create_table(
            'session',
            sa.Column('id', sa.String(), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
            sa.Column('created_at', sa.String(), nullable=False, server_default=sa.text("(datetime('now'))")),
            sa.Column('expires_at', sa.String(), nullable=False),
        )

    # 8. Indexes (safe creation)
    if 'food' in existing_tables or 'food' not in existing_tables:
        op.execute("CREATE INDEX IF NOT EXISTS idx_food_description ON food (description COLLATE NOCASE);")
        op.execute("CREATE INDEX IF NOT EXISTS idx_food_user_id ON food (user_id);")

    if 'session' in existing_tables or 'session' not in existing_tables:
        op.execute("CREATE INDEX IF NOT EXISTS idx_session_expires_at ON session (expires_at);")
        op.execute("CREATE INDEX IF NOT EXISTS idx_session_user_id ON session (user_id);")

    # 9. SQLite Full-Text Search (FTS5) using trigram tokenizer and triggers
    if bind.dialect.name == "sqlite":
        op.execute("""
            CREATE VIRTUAL TABLE IF NOT EXISTS food_fts USING fts5(
                description,
                content='food',
                content_rowid='id',
                tokenize='trigram'
            );
        """)
        op.execute("""
            CREATE TRIGGER IF NOT EXISTS food_ai AFTER INSERT ON food BEGIN
                INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
            END;
        """)
        op.execute("""
            CREATE TRIGGER IF NOT EXISTS food_ad AFTER DELETE ON food BEGIN
                INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
            END;
        """)
        op.execute("""
            CREATE TRIGGER IF NOT EXISTS food_au AFTER UPDATE ON food BEGIN
                INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
                INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
            END;
        """)


def downgrade() -> None:
    """Downgrade initial schema."""
    bind = op.get_bind()
    if bind.dialect.name == "sqlite":
        op.execute("DROP TRIGGER IF EXISTS food_au;")
        op.execute("DROP TRIGGER IF EXISTS food_ad;")
        op.execute("DROP TRIGGER IF EXISTS food_ai;")
        op.execute("DROP TABLE IF EXISTS food_fts;")

    op.execute("DROP INDEX IF EXISTS idx_session_user_id;")
    op.execute("DROP INDEX IF EXISTS idx_session_expires_at;")
    op.execute("DROP INDEX IF EXISTS idx_food_user_id;")
    op.execute("DROP INDEX IF EXISTS idx_food_description;")

    op.drop_table('session', if_exists=True)
    op.drop_table('target', if_exists=True)
    op.drop_table('weight', if_exists=True)
    op.drop_table('logged_food', if_exists=True)
    op.drop_table('logged_foods', if_exists=True)
    op.drop_table('food', if_exists=True)
    op.drop_table('user', if_exists=True)
