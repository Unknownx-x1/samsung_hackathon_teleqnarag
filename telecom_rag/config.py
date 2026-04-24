import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TELECOM_CORPUS_TAG = "telecom_rag_corpus"
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
GENERATION_MODEL = "gpt2"
CHUNK_SIZE = 400
CHUNK_OVERLAP = 80
DEFAULT_TOP_K = 5
