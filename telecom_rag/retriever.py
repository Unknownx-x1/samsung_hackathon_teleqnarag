import os
from typing import List, Tuple

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer, CrossEncoder

from .config import EMBEDDING_MODEL, CHUNK_SIZE, CHUNK_OVERLAP, DEFAULT_TOP_K, USE_RERANKER, RERANKER_MODEL


class TelecomRetriever:
    def __init__(self, model_name: str = EMBEDDING_MODEL):
        self.model = SentenceTransformer(model_name)
        self.use_reranker = USE_RERANKER
        self.reranker = CrossEncoder(RERANKER_MODEL) if self.use_reranker else None
        
        self.index = None
        self.corpus = []
        self.metadata = []

    @staticmethod
    def _chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> List[str]:
        tokens = text.split()
        if len(tokens) <= chunk_size:
            return [text]

        chunks = []
        start = 0
        while start < len(tokens):
            end = min(start + chunk_size, len(tokens))
            chunks.append(" ".join(tokens[start:end]))
            if end == len(tokens):
                break
            start += chunk_size - overlap
        return chunks

    def index_corpus(self, documents: List[dict]) -> None:
        self.corpus = []
        self.metadata = []
        payloads = []

        for doc in documents:
            for chunk in self._chunk_text(doc["text"]):
                self.corpus.append(chunk)
                meta = {"source": doc.get("source", "unknown")}
                if "answer" in doc:
                    meta["answer"] = doc["answer"]
                self.metadata.append(meta)

        embeddings = self.model.encode(self.corpus, convert_to_numpy=True, show_progress_bar=True)
        dimension = embeddings.shape[1]
        self.index = faiss.IndexFlatIP(dimension)
        faiss.normalize_L2(embeddings)
        self.index.add(embeddings)

    def save(self, path: str) -> None:
        os.makedirs(path, exist_ok=True)
        faiss.write_index(self.index, os.path.join(path, "telecom_faiss.index"))
        np.save(os.path.join(path, "metadata.npy"), np.array(self.metadata, dtype=object), allow_pickle=True)
        with open(os.path.join(path, "corpus.txt"), "w", encoding="utf-8") as stream:
            for chunk in self.corpus:
                stream.write(chunk.replace("\n", " ") + "\n---\n")

    def load(self, path: str) -> None:
        self.index = faiss.read_index(os.path.join(path, "telecom_faiss.index"))
        self.metadata = list(np.load(os.path.join(path, "metadata.npy"), allow_pickle=True))
        with open(os.path.join(path, "corpus.txt"), "r", encoding="utf-8") as stream:
            raw = stream.read().split("\n---\n")
        self.corpus = [item.strip() for item in raw if item.strip()]

    def retrieve(self, query: str, top_k: int = DEFAULT_TOP_K) -> List[Tuple[str, dict, float]]:
        if self.index is None:
            raise RuntimeError("Index has not been built or loaded.")

        # Fetch more candidates if we are going to re-rank
        fetch_k = top_k * 4 if self.use_reranker else top_k

        query_embedding = self.model.encode([query], convert_to_numpy=True)
        faiss.normalize_L2(query_embedding)
        distances, indices = self.index.search(query_embedding, fetch_k)
        
        results = []
        for score, idx in zip(distances[0], indices[0]):
            if idx < 0 or idx >= len(self.corpus):
                continue
            results.append((self.corpus[idx], self.metadata[idx], float(score)))
            
        if self.use_reranker and results:
            # Prepare pairs for cross-encoder scoring
            pairs = [[query, text] for text, meta, score in results]
            rerank_scores = self.reranker.predict(pairs)
            
            # Update scores and sort descending
            for i in range(len(results)):
                results[i] = (results[i][0], results[i][1], float(rerank_scores[i]))
            results.sort(key=lambda x: x[2], reverse=True)
            
            # Keep only the requested top_k
            results = results[:top_k]
            
        return results
