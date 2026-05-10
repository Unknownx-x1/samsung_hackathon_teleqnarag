import os
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TELECOM_CORPUS_TAG = "telecom_rag_corpus"
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
RERANKER_MODEL = os.getenv("RERANKER_MODEL", "cross-encoder/ms-marco-MiniLM-L-6-v2")
USE_RERANKER = True

# Generative Model Settings
# You can use "local_hf" for the old gpt2 pipeline, or "api" for OpenAI-compatible endpoints (Groq, Ollama, OpenAI)
GENERATION_MODE = os.getenv("GENERATION_MODE", "api") 

# API Settings (Defaults to Groq's fast Llama-3, but can be switched to Ollama/OpenAI)
API_BASE_URL = os.getenv("API_BASE_URL", "https://api.groq.com/openai/v1")
API_KEY = os.getenv("GROQ_API_KEY", "")
API_MODEL = os.getenv("API_MODEL", "llama-3.1-8b-instant") # For Ollama, use "llama3"

# Legacy HuggingFace Setting
GENERATION_MODEL = "gpt2"

CHUNK_SIZE = 400
CHUNK_OVERLAP = 80
DEFAULT_TOP_K = 5

