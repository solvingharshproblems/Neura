import requests
import json

base_url = "http://localhost:8080"

print("Checking Root...")
try:
    res = requests.get(f"{base_url}/")
    print(res.status_code, res.text)
    print(res.json())
except Exception as e:
    print(e)
    
print("\nCreating User...")
user_id = None
try:
    res = requests.post(f"{base_url}/api/users/", json={"username": "test_user_1", "preferred_language": "C++"})
    print(res.json())
    user_id = res.json().get("id")
except Exception as e:
    print(e)

print("\nCreating Conversation...")
conv_id = None
try:
    if user_id is not None:
        res = requests.post(f"{base_url}/api/conversations/", json={"title": "My first chat", "user_id": user_id})
        print(res.json())
        conv_id = res.json().get("id")
except Exception as e:
    print(e)

print("\nTesting Chat (Ollama might be slow or not running)...")
try:
    if conv_id is not None:
        chat_req = {
            "conversation_id": conv_id,
            "message": "Hello, can you help me learn dynamic programming?"
        }
        res = requests.post(f"{base_url}/api/chat/", json=chat_req)
        print(res.status_code)
        print(res.json())
except Exception as e:
    print(e)
    
print("\nGenerating Roadmap...")
try:
    roadmap_req = {
        "current_knowledge": "Basic programming",
        "goal": "Get better at CP",
        "available_time": "10 hours a week",
        "weak_topics": "DP and Trees"
    }
    res = requests.post(f"{base_url}/api/roadmap/generate", json=roadmap_req)
    print(res.status_code)
    print(res.json())
except Exception as e:
    print(e)
