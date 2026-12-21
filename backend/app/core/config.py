from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "DSA Mentor AI"
    API_V1_STR: str = "/api"
    
    # SQLite Database URL
    DATABASE_URL: str = "sqlite:///./sql_app.db"
    
    # LLM Settings
    GEMINI_API_KEY: Optional[str] = None
    DEFAULT_MODEL: str = "gemini-1.5-pro"
    
    # RAG Settings
    QDRANT_PATH: str = "./qdrant_data"
    QDRANT_COLLECTION: str = "dsa_knowledge"
    EMBEDDING_MODEL: str = "BAAI/bge-small-en-v1.5"
    
    class Config:
        env_file = ".env"

settings = Settings()
