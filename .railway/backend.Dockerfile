# backend/Dockerfile for Railway, built from the repository root. Railway only
# accepts a cache mount whose id carries the service's own id, so the shared
# Dockerfile's `RUN --mount` cannot build there. Keep the versions in step.
FROM python:3.14-slim AS builder
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0 UV_PROJECT_ENVIRONMENT=/opt/venv
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-install-project --no-cache

FROM python:3.14-slim
COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" PYTHONPATH=/app
WORKDIR /app
# Named one by one: no .env or secrets/ from a local checkout can get in.
COPY backend/alembic.ini ./
COPY backend/alembic ./alembic
COPY backend/app ./app
COPY backend/mcp_server ./mcp_server
COPY backend/plugin_runner ./plugin_runner
# An empty host listens on IPv4 and IPv6; Railway's private network uses both.
CMD ["uvicorn", "app.main:app", "--host", "", "--port", "8000"]
