from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://paylark:paylark@localhost:5432/paylark"
    # Comma-separated so it is easy to set on a hosting dashboard.
    cors_origins: str = "http://localhost:3000"
    enable_fault_injection: bool = True
    # Single-user app: every request acts as this user (see ASSUMPTIONS.md).
    demo_user_id: int = 1

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
