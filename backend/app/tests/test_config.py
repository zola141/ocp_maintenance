import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_vercel_requires_durable_database_secret_and_blob_token():
    with pytest.raises(ValidationError, match="DATABASE_URL"):
        Settings(vercel=True)


def test_vercel_accepts_postgresql_url_and_configured_secrets():
    settings = Settings(
        vercel=True,
        database_url="postgresql://user:password@db.example.com/maintenance",
        secret_key="s" * 48,
        blob_read_write_token="blob-token",
    )

    assert settings.vercel
