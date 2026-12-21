import uvicorn
import sys
import os

if __name__ == "__main__":
    # Ensure the current directory is in the path
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))
    
    print("Starting DSA Mentor AI Backend...")
    # Run the FastAPI app using Uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000)
