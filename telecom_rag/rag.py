from typing import List, Dict

from transformers import pipeline

from .config import GENERATION_MODEL, DEFAULT_TOP_K
from .retriever import TelecomRetriever


class TelecomRAG:
    def __init__(self, retriever: TelecomRetriever, model_name: str = GENERATION_MODEL):
        self.retriever = retriever
        self.generator = pipeline("text-generation", model=model_name, device=-1)

    @staticmethod
    def _normalize_text(text: str) -> str:
        return " ".join(str(text).lower().strip().split())

    def build_prompt(self, question: str, retrieved: List[Dict[str, str]]) -> str:
        context_blocks = []
        for idx, (text, meta, score) in enumerate(retrieved, start=1):
            source = meta.get("source", f"chunk_{idx}")
            context_blocks.append(f"- Source [{source}]: {text}")

        context = "\n".join(context_blocks)
        prompt = (
            "You are a telecom RAN assistant. Use the context below to answer the question clearly and concisely.\n"
            "Cite sources when helpful.\n\n"
            f"Context:\n{context}\n\nQuestion: {question}\nAnswer:"
        )
        return prompt

    def answer(self, question: str, top_k: int = DEFAULT_TOP_K, max_new_tokens: int = 128) -> Dict[str, object]:
        retrieved = self.retriever.retrieve(question, top_k=top_k)
        normalized_question = self._normalize_text(question)

        exact_answer = None
        for text, meta, _ in retrieved:
            if meta.get("answer") and self._normalize_text(text) == normalized_question:
                exact_answer = meta["answer"]
                break

        if exact_answer is not None:
            answer = exact_answer
        else:
            prompt = self.build_prompt(question, retrieved)
            result = self.generator(prompt, max_new_tokens=max_new_tokens, do_sample=False)[0]
            generated_text = result["generated_text"].strip()
            if generated_text.startswith(prompt):
                answer = generated_text[len(prompt):].strip()
            else:
                answer = generated_text

        return {
            "question": question,
            "answer": answer,
            "sources": [meta.get("source") for _, meta, _ in retrieved],
            "retrieval": [
                {"source": meta.get("source"), "text": text, "score": score}
                for text, meta, score in retrieved
            ],
        }
