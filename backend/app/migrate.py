"""Run Alembic migrations from code (used by the seed command and tests)."""
from alembic import command
from alembic.config import Config

from app.config import BACKEND_DIR


def upgrade_head(database_url: str) -> None:
    cfg = Config(BACKEND_DIR / "alembic.ini")
    cfg.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))
    cfg.attributes["configure_logger"] = False
    command.upgrade(cfg, "head")
