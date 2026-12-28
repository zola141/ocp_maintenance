from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import SecretStr, model_validator

class Settings(BaseSettings):
    database_url: str = "sqlite:///./ocp.db"
    secret_key: str = "local-development-change-me"
    password_reset_token: SecretStr | None = None
    access_token_expire_minutes: int = 480
    upload_dir: str = "./uploads"
    blob_read_write_token: str | None = None
    vercel: bool = False
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @model_validator(mode="after")
    def validate_vercel_settings(self):
        if self.password_reset_token and len(self.password_reset_token.get_secret_value()) < 32:
            raise ValueError("PASSWORD_RESET_TOKEN must be at least 32 characters")
        if self.vercel:
            missing = []
            if not self.database_url.lower().startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
                missing.append("DATABASE_URL must point to PostgreSQL")
            if self.secret_key == "local-development-change-me" or len(self.secret_key.strip()) < 32:
                missing.append("SECRET_KEY must be at least 32 characters and not the local default")
            if not self.blob_read_write_token or not self.blob_read_write_token.strip():
                missing.append("BLOB_READ_WRITE_TOKEN must be configured")
            if missing:
                raise ValueError("Invalid Vercel configuration: " + "; ".join(missing))
        return self

settings = Settings()

