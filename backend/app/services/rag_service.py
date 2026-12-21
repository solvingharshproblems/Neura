import os
from qdrant_client import QdrantClient
from langchain_qdrant import QdrantVectorStore
from langchain_huggingface import HuggingFaceEmbeddings
from app.core.config import settings

class RAGService:
    def __init__(self):
        # We ensure the path exists to avoid errors on fresh start
        os.makedirs(settings.QDRANT_PATH, exist_ok=True)
        
        self.embeddings = HuggingFaceEmbeddings(
            model_name=settings.EMBEDDING_MODEL
        )
        
        self.client = QdrantClient(path=settings.QDRANT_PATH)
        
        # Create collection if it doesn't exist (bge-small-en-v1.5 has 384 dims)
        if not self.client.collection_exists(settings.QDRANT_COLLECTION):
            from qdrant_client.models import VectorParams, Distance
            self.client.create_collection(
                collection_name=settings.QDRANT_COLLECTION,
                vectors_config=VectorParams(size=384, distance=Distance.COSINE)
            )
        
        # Initialize the vector store pointing to our local Qdrant
        self.vector_store = QdrantVectorStore(
            client=self.client,
            collection_name=settings.QDRANT_COLLECTION,
            embedding=self.embeddings,
        )
        
    def retrieve_context(self, query: str, top_k: int = 3) -> str:
        """Searches the vector DB and formats the context as a single string."""
        try:
            results = self.vector_store.similarity_search(query, k=top_k)
            if not results:
                return ""
                
            formatted_context = "REFERENCE KNOWLEDGE:\n"
            for doc in results:
                # Add source metadata if available
                source = doc.metadata.get("source", "Unknown Source")
                formatted_context += f"--- Source: {source} ---\n{doc.page_content}\n\n"
                
            return formatted_context.strip()
        except Exception as e:
            # If collection doesn't exist yet, return empty
            return ""
            
rag_service = RAGService()
