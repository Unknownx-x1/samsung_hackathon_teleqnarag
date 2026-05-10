from typing import List


def mean_reciprocal_rank(retrieved_ids: List[List[int]], ground_truth: List[int]) -> float:
    reciprocal_ranks = []
    for results, truth in zip(retrieved_ids, ground_truth):
        rank = next((idx + 1 for idx, value in enumerate(results) if value == truth), None)
        reciprocal_ranks.append(1.0 / rank if rank else 0.0)
    return sum(reciprocal_ranks) / max(1, len(reciprocal_ranks))


def top_k_accuracy(retrieved_ids: List[List[int]], ground_truth: List[int], k: int) -> float:
    correct = sum(1 for results, truth in zip(retrieved_ids, ground_truth) if truth in results[:k])
    return correct / max(1, len(ground_truth))


import re

def normalize_text(s: str) -> str:
    """Removing articles, punctuation, and standardizing whitespace."""
    s = s.lower()
    s = re.sub(r'\b(a|an|the)\b', ' ', s)
    s = re.sub(r'[^\w\s]', '', s)
    return " ".join(s.split())

def accuracy(predictions: List[str], references: List[str]) -> float:
    # Token overlap match: Check if the key words of the reference are in the prediction
    correct = 0
    for pred, ref in zip(predictions, references):
        # Extract just the answer text (ignoring "option 1: " prefix)
        ref_clean = ref.split(":", 1)[-1] if ":" in ref else ref
        
        pred_tokens = set(normalize_text(pred).split())
        ref_tokens = set(normalize_text(ref_clean).split())
        
        if not ref_tokens:
            continue
            
        overlap = len(pred_tokens.intersection(ref_tokens))
        recall = overlap / len(ref_tokens)
        
        # If the LLM prediction contains at least 50% of the key words from the reference, count as correct
        if recall >= 0.5:
            correct += 1
            
    return correct / max(1, len(references))


def recall(retrieved_ids: List[List[int]], ground_truth: List[int]) -> float:
    hits = sum(1 for results, truth in zip(retrieved_ids, ground_truth) if truth in results)
    return hits / max(1, len(ground_truth))


def faithfulness(answer_sources: List[List[str]], expected_sources: List[List[str]]) -> float:
    matches = 0
    for answer_list, expected_list in zip(answer_sources, expected_sources):
        if set(answer_list) & set(expected_list):
            matches += 1
    return matches / max(1, len(answer_sources))


def compute_metrics(predictions: List[str], references: List[str], retrieved_ids: List[List[int]], ground_truth: List[int],
                   answer_sources: List[List[str]], expected_sources: List[List[str]], k: int = 5) -> dict:
    return {
        "mrr": mean_reciprocal_rank(retrieved_ids, ground_truth),
        "top_k_accuracy": top_k_accuracy(retrieved_ids, ground_truth, k),
        "accuracy": accuracy(predictions, references),
        "recall": recall(retrieved_ids, ground_truth),
        "faithfulness": faithfulness(answer_sources, expected_sources),
    }
