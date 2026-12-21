from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from app.core.config import settings
from app.api.routes import chat, roadmap
from app.database.database import engine, get_db
from app.models import domain, schemas

# Create database tables
domain.Base.metadata.create_all(bind=engine)

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Trigger ingestion automatically on startup if vector DB is empty
    from app.services.ingest_service import ingest_service
    ingest_service.ingest_if_empty()
    yield
    # Cleanup if needed

app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

# Include routers
app.include_router(chat.router, prefix=f"{settings.API_V1_STR}/chat", tags=["Chat"])
app.include_router(roadmap.router, prefix=f"{settings.API_V1_STR}/roadmap", tags=["Roadmap"])

@app.get("/")
def read_root():
    return {"message": "Welcome to DSA Mentor AI Backend"}

# Utility endpoints for easy testing
@app.post(f"{settings.API_V1_STR}/users/", response_model=schemas.User, tags=["Users"])
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = domain.User(username=user.username, preferred_language=user.preferred_language)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post(f"{settings.API_V1_STR}/conversations/", response_model=schemas.Conversation, tags=["Conversations"])
def create_conversation(conv: schemas.ConversationCreate, db: Session = Depends(get_db)):
    db_conv = domain.Conversation(title=conv.title, user_id=conv.user_id)
    db.add(db_conv)
    db.commit()
    db.refresh(db_conv)
    return db_conv
