from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class MessageBase(BaseModel):
    role: str
    content: str

class MessageCreate(MessageBase):
    pass

class Message(MessageBase):
    id: int
    conversation_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class ConversationBase(BaseModel):
    title: str

class ConversationCreate(ConversationBase):
    user_id: int

class Conversation(ConversationBase):
    id: int
    user_id: int
    created_at: datetime
    messages: List[Message] = []
    
    class Config:
        from_attributes = True

class UserTopicBase(BaseModel):
    topic_name: str
    status: str

class UserTopicCreate(UserTopicBase):
    pass

class UserTopic(UserTopicBase):
    id: int
    user_id: int
    updated_at: datetime
    
    class Config:
        from_attributes = True

class UserBase(BaseModel):
    username: str
    preferred_language: Optional[str] = "Python"
    learning_goals: Optional[str] = None

class UserCreate(UserBase):
    pass

class User(UserBase):
    id: int
    topics: List[UserTopic] = []
    
    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    conversation_id: int
    message: str

class RoadmapRequest(BaseModel):
    current_knowledge: str
    goal: str
    available_time: str
    weak_topics: str
