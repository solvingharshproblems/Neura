from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models import domain, schemas
from app.services.llm_service import llm_service

router = APIRouter()

@router.post("/", response_model=schemas.Message)
def chat_with_mentor(request: schemas.ChatRequest, db: Session = Depends(get_db)):
    # Verify conversation exists
    conversation = db.query(domain.Conversation).filter(domain.Conversation.id == request.conversation_id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
        
    # Save user message
    user_msg = domain.Message(conversation_id=conversation.id, role="user", content=request.message)
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)
    
    # Run memory extraction to update the user's long-term memory
    from app.services.memory_service import memory_service
    memory_service.extract_and_update(db, conversation.user, request.message)
    
    # Get last 20 messages for context (increased for Phase 3)
    chat_history = db.query(domain.Message).filter(
        domain.Message.conversation_id == conversation.id
    ).order_by(domain.Message.created_at.asc()).limit(20).all()
    
    # Exclude the very last one we just added from history, though technically get_chat_response handles it
    # We will pass the full history up to the previous message, and the new message
    history_for_llm = chat_history[:-1] if chat_history else []
    
    # Generate AI response
    try:
        ai_response_content = llm_service.get_chat_response(conversation.user, history_for_llm, request.message)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
        
    # Save AI message
    ai_msg = domain.Message(conversation_id=conversation.id, role="assistant", content=ai_response_content)
    db.add(ai_msg)
    db.commit()
    db.refresh(ai_msg)
    
    return ai_msg
