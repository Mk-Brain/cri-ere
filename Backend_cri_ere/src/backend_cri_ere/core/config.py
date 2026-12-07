from pathlib import Path
from typing import List
from pydantic import AnyHttpUrl, MySQLDsn, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


ENV_FILE_PATH = env_file = Path(__file__).resolve().parents[3] / ".env"

class Settings(BaseSettings):
    PROJECT_NAME: str = "Backend CRI ERE"
    
    BACKEND_CORS_ORIGINS: List[AnyHttpUrl] = [
        "http://localhost:5173",
    ]

    # Paramètres individuels de la base de données
    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str
    DB_NAME: str

    GOOGLE_APPLICATION_CREDENTIALS: str

    RESEND_API_KEY: str

    FRONTEND_BASE_URL: str = "http://192.168.10.150:5173"

    # Paramètres de stockage
    STORAGE_BUCKET_NAME: str
    STORAGE_BUCKET_URL: str
    STORAGE_ACCESS_KEY_ID: str
    STORAGE_ACCESS_KEY: str
    STORAGE_REGION: str

    # Propriété calculée pour fabriquer l'URL de BDD SQLAlchemy dynamiquement
    @computed_field
    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        return f"mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"

    model_config = SettingsConfigDict(
        env_file=ENV_FILE_PATH,
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()