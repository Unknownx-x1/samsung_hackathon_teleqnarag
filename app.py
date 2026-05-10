import argparse
import json
import os

from telecom_rag.config import DEFAULT_TOP_K
from telecom_rag.data_loader import load_teleqna_dataset, load_oran_dataset, load_simu5g_dataset, build_corpus
from telecom_rag.rag import TelecomRAG
from telecom_rag.retriever import TelecomRetriever


def main() -> None:
    parser = argparse.ArgumentParser(description="Telecom RAG command-line tool")
    parser.add_argument("--index", type=str, help="Path to corpus data or index directory")
    parser.add_argument("--query", type=str, help="Question to ask the telecom RAG system")
    parser.add_argument("--source", type=str, choices=["teleqna", "oran", "simu5g"], default="teleqna",
                        help="Dataset source type for indexing")
    parser.add_argument("--top-k", type=int, default=DEFAULT_TOP_K, help="Number of retrieved documents")
    parser.add_argument("--save-index", type=str, help="Directory to save the built index")
    parser.add_argument("--load-index", type=str, help="Directory to load an existing index")
    args = parser.parse_args()

    retriever = TelecomRetriever()

    if args.load_index:
        retriever.load(args.load_index)
        print(f"Loaded existing index from {args.load_index}")
    elif args.index:
        try:
            if args.source == "teleqna":
                raw_items = load_teleqna_dataset(args.index)
                for item in raw_items:
                    # Combine question and explanation for better retrieval context
                    explanation = item.get("explanation", "")
                    answer = item.get("answer", "")
                    combined_text = f"Question: {item.get('question', '')}\nAnswer: {answer}\nExplanation: {explanation}"
                    item["combined_text"] = combined_text
                documents = build_corpus(raw_items, text_key="combined_text")
            elif args.source == "oran":
                raw_items = load_oran_dataset(args.index)
                documents = build_corpus(raw_items, text_key="text")
            elif args.source == "simu5g":
                raw_items = load_simu5g_dataset(args.index)
                documents = build_corpus(raw_items, text_key="text")
        except Exception as exc:
            raise RuntimeError(
                f"Failed to load dataset from {args.index} with source {args.source}: {exc}"
            ) from exc

        retriever.index_corpus(documents)
        print(f"Indexed {len(documents)} documents from {args.index}")
        if args.save_index:
            retriever.save(args.save_index)
            print(f"Saved index to {args.save_index}")
    else:
        parser.error("Either --index or --load-index is required.")

    if args.query:
        rag = TelecomRAG(retriever)
        result = rag.answer(args.query, top_k=args.top_k)
        print("\n=== Answer ===")
        print(result["answer"])
        print("\n=== Sources ===")
        print(json.dumps(result["sources"], indent=2))
        print("\n=== Retrieval Details ===")
        print(json.dumps(result["retrieval"], indent=2))
    else:
        print("No query supplied. Use --query to ask a telecom question.")


if __name__ == "__main__":
    main()
