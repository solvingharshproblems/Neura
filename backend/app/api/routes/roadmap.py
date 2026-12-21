from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.models import schemas
from app.services.llm_service import llm_service

router = APIRouter()

class RoadmapResponse(BaseModel):
    roadmap: str

@router.post("/generate", response_model=RoadmapResponse)
def generate_roadmap(request: schemas.RoadmapRequest):
    try:
        roadmap = llm_service.generate_roadmap(
            current_knowledge=request.current_knowledge,
            goal=request.goal,
            available_time=request.available_time,
            weak_topics=request.weak_topics
        )
        return {"roadmap": roadmap}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
