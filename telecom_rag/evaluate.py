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


def accuracy(predictions: List[str], references: List[str]) -> float:
    correct = sum(1 for pred, ref in zip(predictions, references) if pred.strip().lower() == ref.strip().lower())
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
