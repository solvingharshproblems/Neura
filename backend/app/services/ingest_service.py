import os
import shutil
from git import Repo
from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.services.rag_service import rag_service
from app.core.config import settings

class IngestService:
    def __init__(self):
        self.repos = [
            "https://github.com/solvingharshproblems/DSA.git",
            "https://github.com/solvingharshproblems/CP.git"
        ]
        self.data_dir = os.path.join(os.path.dirname(__file__), "..", "..", "data", "repos")

    def _clone_repos(self):
        os.makedirs(self.data_dir, exist_ok=True)
        for repo_url in self.repos:
            repo_name = repo_url.split("/")[-1].replace(".git", "")
            repo_path = os.path.join(self.data_dir, repo_name)
            if not os.path.exists(repo_path):
                print(f"Cloning {repo_name}...")
                Repo.clone_from(repo_url, repo_path)
            else:
                print(f"Repo {repo_name} already exists. Pulling latest...")
                repo = Repo(repo_path)
                repo.remotes.origin.pull()
                
    def _load_and_chunk_documents(self):
        documents = []
        # Support markdown and standard code files
        glob_patterns = ["**/*.md", "**/*.cpp", "**/*.py", "**/*.java"]
        
        for repo_url in self.repos:
            repo_name = repo_url.split("/")[-1].replace(".git", "")
            repo_path = os.path.join(self.data_dir, repo_name)
            
            for pattern in glob_patterns:
                loader = DirectoryLoader(
                    repo_path, 
                    glob=pattern, 
                    loader_cls=TextLoader, 
                    loader_kwargs={'autodetect_encoding': True},
                    show_progress=True
                )
                try:
                    docs = loader.load()
                    documents.extend(docs)
                except Exception as e:
                    print(f"Error loading {pattern} in {repo_name}: {e}")
                    
        # Split documents
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            length_function=len
        )
        chunks = text_splitter.split_documents(documents)
        return chunks

    def ingest_if_empty(self):
        # Check if Qdrant collection is already populated
        try:
            # We can check by doing a simple similarity search. 
            # If no results, assume empty. Alternatively, we can check client collection details.
            collection_info = rag_service.client.get_collection(settings.QDRANT_COLLECTION)
            if collection_info.points_count > 0:
                print("Vector database is already populated. Skipping ingestion.")
                return
        except Exception:
            # Collection might not exist yet
            pass

        print("Starting initial document ingestion...")
        self._clone_repos()
        chunks = self._load_and_chunk_documents()
        
        if chunks:
            print(f"Indexing {len(chunks)} document chunks into Qdrant...")
            rag_service.vector_store.add_documents(chunks)
            print("Ingestion complete!")
        else:
            print("No documents found to ingest.")

ingest_service = IngestService()
