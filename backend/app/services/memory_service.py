from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models import domain
from pydantic import BaseModel, Field
from typing import List, Optional
import os

class MemoryExtraction(BaseModel):
    learning_goals: Optional[str] = Field(description="Any updated learning goals")
    completed_topics: List[str] = Field(default_factory=list, description="List of newly completed topics")
    in_progress_topics: List[str] = Field(default_factory=list, description="List of topics they are currently learning")
    weak_topics: List[str] = Field(default_factory=list, description="List of topics they struggle with")

class MemoryService:
    def __init__(self):
        if settings.GEMINI_API_KEY:
            os.environ["GOOGLE_API_KEY"] = settings.GEMINI_API_KEY
            
        llm = ChatGoogleGenerativeAI(
            model=settings.DEFAULT_MODEL,
            temperature=0
        )
        self.structured_llm = llm.with_structured_output(MemoryExtraction)
        
        self.extraction_prompt = """You are a memory extraction service. 
Analyze the user's latest message and their previous memory state to determine if there are any updates to their learning profile.
Extract the relevant topics according to the schema."""

    def extract_and_update(self, db: Session, user: domain.User, new_message: str):
        # Create a summary of current topics to help the LLM understand context
        current_topics = [f"{t.topic_name} ({t.status})" for t in user.topics]
        
        prompt = f"""
Current User State:
- Learning Goals: {user.learning_goals}
- Current Topics: {', '.join(current_topics) if current_topics else 'None'}

User's Latest Message:
"{new_message}"

Extract any new memory updates.
"""
        messages = [
            SystemMessage(content=self.extraction_prompt),
            HumanMessage(content=prompt)
        ]
        
        try:
            extracted_data = self.structured_llm.invoke(messages)
            
            # Update learning goals if provided
            if extracted_data.learning_goals:
                user.learning_goals = extracted_data.learning_goals
                
            # Process topics
            self._update_topics(db, user, extracted_data.completed_topics, "COMPLETED")
            self._update_topics(db, user, extracted_data.in_progress_topics, "IN_PROGRESS")
            self._update_topics(db, user, extracted_data.weak_topics, "WEAK")
            
            db.commit()
            db.refresh(user)
        except Exception as e:
            print(f"Memory extraction failed: {e}")
            # Non-blocking, we just skip memory update if parsing fails
            
    def _update_topics(self, db: Session, user: domain.User, topics: list, status: str):
        if not topics:
            return
            
        for topic_name in topics:
            if not isinstance(topic_name, str):
                continue
                
            topic_name = topic_name.strip().title()
            
            # Check if topic already exists for this user
            existing_topic = next((t for t in user.topics if t.topic_name == topic_name), None)
            
            if existing_topic:
                existing_topic.status = status
            else:
                new_topic = domain.UserTopic(user_id=user.id, topic_name=topic_name, status=status)
                db.add(new_topic)
                user.topics.append(new_topic)

memory_service = MemoryService()
