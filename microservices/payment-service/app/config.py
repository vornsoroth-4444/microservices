from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = Field(min_length=1, repr=False)
    database_host_override: str | None = None
    checkout_secret: str = Field(default="", repr=False)
    iam_url: str = "http://localhost:9000"
    iam_issuer: str = "http://localhost:9000"
    customer_url: str = "http://localhost:9091"
    product_image_dir: str = "product-images"
    product_url: str = "http://localhost:9093"
    order_url: str = "http://localhost:9092"
    bakong_api_url: str = "https://api-bakong.nbc.gov.kh"
    bakong_token: str = Field(default="", repr=False)
    bakong_email: str = ""
    bakong_account_id: str = ""
    bakong_merchant_name: str = "Example Shop"
    bakong_merchant_city: str = "Phnom Penh"
    stripe_secret_key: str = Field(default="", repr=False)
    stripe_public_key: str = ""
    stripe_webhook_secret: str = Field(default="", repr=False)
    stripe_api_version: str = "2026-03-25.dahlia"
    app_base_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:5173"
    payment_check_interval_seconds: int = Field(default=120, ge=60, le=600)


settings = Settings()
