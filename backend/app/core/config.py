from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    database_url: str = "sqlite:///./ocp.db"
    secret_key: str = "local-development-change-me"
    access_token_expire_minutes: int = 480
    upload_dir: str = "./uploads"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()

