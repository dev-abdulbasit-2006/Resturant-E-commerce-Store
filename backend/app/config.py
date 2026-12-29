from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    supabase_url: str = ""  # https://PROJECT_REF.supabase.co
    cors_origins: str = "http://localhost:5173,http://localhost:5174"  # customer, admin
    rate_limit_per_minute: int = 120
    client_ip_header: str = ""  # on Render: cf-connecting-ip
    # Bank transfer is offered only when bank_iban is filled in.
    bank_name: str = ""
    bank_account_title: str = ""
    bank_iban: str = ""
    # TEST ONLY: fake JazzCash/Easypaisa/card. Never true on the live site.
    payment_mock: bool = False


def sqlalchemy_url(url: str) -> str:
    return url.replace("postgresql://", "postgresql+psycopg://", 1)


settings = Settings()
