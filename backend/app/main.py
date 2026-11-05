"""FastAPI app factory. Run: uv run uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.config import Settings, get_settings
from app.db import make_engine, make_sessionmaker
from app.routers import auth, banks, exams, my_words, placement, stats, study
from app.services.auth import RateLimiter


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        engine.dispose()

    app = FastAPI(
        title="Vazheban API",
        version="0.1.0",
        root_path=settings.root_path,
        lifespan=lifespan,
        # operationId = function name, so the generated TS client gets readable names
        generate_unique_id_function=lambda route: route.name,
    )
    app.state.settings = settings
    app.state.sessionmaker = make_sessionmaker(engine)
    app.state.login_limiter = RateLimiter(settings.login_rate_per_min, window=60)

    app.include_router(auth.router)
    app.include_router(banks.router)
    app.include_router(placement.router)
    app.include_router(study.router)
    app.include_router(stats.router)
    app.include_router(my_words.router)
    app.include_router(exams.router)

    @app.get("/healthz", tags=["meta"], responses={503: {"description": "Database unreachable"}})
    def healthz() -> JSONResponse:
        """Liveness + database check for deploy.sh and monitoring (nginx also serves /healthz)."""
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
        except Exception:  # noqa: BLE001 — any DB failure means "not healthy"
            return JSONResponse({"status": "error", "db": "error"}, status_code=503)
        return JSONResponse({"status": "ok", "db": "ok"})

    # nginx serves /audio in production; this is for local development.
    if settings.audio_dir.is_dir():
        app.mount("/audio", StaticFiles(directory=settings.audio_dir), name="audio")

    return app


app = create_app()
