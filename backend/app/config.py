from pydantic_settings import BaseSettings
from pydantic import Field

class Settings(BaseSettings):
    DATABASE_URL: str = Field(default="sqlite+aiosqlite:///:memory:")
    TEST_DATABASE_URL: str = Field(default="sqlite+aiosqlite:///:memory:")
    JWT_SECRET: str = Field(default="8f5db9990525bd9df5359cd0b37cc226685f0962aa3b0b5e28a529a67448cc29")
    JWT_ALGORITHM: str = Field(default="HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=1440)
    AI_PROVIDER: str = Field(default="ollama")  # "ollama", "gemini", "openai"
    OLLAMA_BASE_URL: str = Field(default="http://localhost:11434")
    OLLAMA_MODEL: str = Field(default="qwen2.5:3b")
    OLLAMA_VISION_MODEL: str = Field(default="qwen2.5:3b")
    OPENAI_API_KEY: str = Field(default="mock-key")
    LLM_MODEL: str = Field(default="gpt-4o-mini")
    GEMINI_API_KEY: str = Field(default="mock-key-for-testing")
    GEMINI_MODEL: str = Field(default="gemini-2.5-flash")
    CORS_ORIGINS: str = Field(default="*")
    RESEND_API_KEY: str = Field(default="")
    RESEND_FROM_EMAIL: str = Field(default="SocraticMind <onboarding@resend.dev>")
    GOOGLE_CLIENT_ID: str = Field(default="")
    FRONTEND_URL: str = Field(default="http://localhost:5173")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
