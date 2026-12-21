from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.core.config import settings
import os

class LLMService:
    def __init__(self):
        # We ensure the API key is set in environment for Google GenAI client
        if settings.GEMINI_API_KEY:
            os.environ["GOOGLE_API_KEY"] = settings.GEMINI_API_KEY
            
        self.llm = ChatGoogleGenerativeAI(
            model=settings.DEFAULT_MODEL,
            temperature=0.7
        )
        self.system_prompt = """You are DSA Mentor AI, a world-class Data Structures & Algorithms and Competitive Programming coach. 
You combine the knowledge of ChatGPT, LeetCode, Striver, and GitHub Copilot.
Provide clear explanations, suggest optimal approaches, analyze time and space complexity, and guide users step-by-step.
When dealing with code, provide insights on debugging and alternative solutions."""

    def get_chat_response(self, user, chat_history, new_message: str) -> str:
        from app.services.rag_service import rag_service
        
        # 1. Retrieve relevant context based on the new message
        context = rag_service.retrieve_context(new_message)
        
        # 2. Build the system prompt with long-term memory
        completed_topics = [t.topic_name for t in user.topics if t.status == "COMPLETED"]
        in_progress_topics = [t.topic_name for t in user.topics if t.status == "IN_PROGRESS"]
        weak_topics = [t.topic_name for t in user.topics if t.status == "WEAK"]
        
        memory_str = f"""
User Profile Memory:
- Preferred Language: {user.preferred_language or 'Not specified'}
- Learning Goals: {user.learning_goals or 'Not specified'}

Learning Progress:
- Completed Topics: {', '.join(completed_topics) if completed_topics else 'None'}
- In Progress Topics: {', '.join(in_progress_topics) if in_progress_topics else 'None'}
- Weak Topics: {', '.join(weak_topics) if weak_topics else 'None'}
"""
        
        final_system_prompt = self.system_prompt + "\n" + memory_str
        if context:
            final_system_prompt += f"\n\nREFERENCE KNOWLEDGE:\n{context}\n\nUse the above reference knowledge to help answer the user if applicable."
            
        messages = [SystemMessage(content=final_system_prompt)]
        
        for msg in chat_history:
            if msg.role == "user":
                messages.append(HumanMessage(content=msg.content))
            else:
                messages.append(AIMessage(content=msg.content))
                
        messages.append(HumanMessage(content=new_message))
        
        response = self.llm.invoke(messages)
        return response.content
        
    def generate_roadmap(self, current_knowledge: str, goal: str, available_time: str, weak_topics: str) -> str:
        prompt = f"""You are a personalized learning roadmap generator for Data Structures and Algorithms.
Based on the following user profile, generate a structured, week-by-week learning roadmap.

Current Knowledge: {current_knowledge}
Goal: {goal}
Available Time: {available_time}
Weak Topics: {weak_topics}

Format the output clearly with weekly milestones, daily topics, and suggested practice areas."""
        
        messages = [
            SystemMessage(content=self.system_prompt),
            HumanMessage(content=prompt)
        ]
        
        response = self.llm.invoke(messages)
        return response.content

llm_service = LLMService()
