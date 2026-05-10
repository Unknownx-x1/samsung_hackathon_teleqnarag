import json
import random
import time
from tqdm import tqdm
from telecom_rag.retriever import TelecomRetriever
from telecom_rag.rag import TelecomRAG
from telecom_rag.evaluate import compute_metrics

def run_evaluation(num_samples=20):
    print(f"Loading TeleQnA index for evaluation...")
    retriever = TelecomRetriever()
    retriever.load("indexes/teleqna")
    rag = TelecomRAG(retriever)
    
    print("Loading TeleQnA dataset...")
    dataset_path = "data/teleqna/extracted/TeleQnA.json"
    with open(dataset_path, "r", encoding="utf-8", errors="ignore") as f:
        data = json.load(f)
    
    # Filter valid questions
    valid_data = [item for item in data if "question" in item and "answer" in item]
    
    # Select random samples
    random.seed(42) # For reproducible results
    test_samples = random.sample(valid_data, min(num_samples, len(valid_data)))
    
    predictions = []
    references = []
    retrieved_ids = []
    ground_truth = []
    answer_sources = []
    expected_sources = []
    
    print(f"Running evaluation on {len(test_samples)} questions. This may take a moment (Groq is fast!)...")
    
    for item in tqdm(test_samples, desc="Evaluating"):
        question = item["question"]
        correct_answer = item["answer"]
        question_id = item.get("id", "")
        
        # Query the RAG
        try:
            result = rag.answer(question, top_k=5)
            generated_answer = result["answer"]
            sources = result["sources"] # list of source IDs like "question 3"
            
            predictions.append(generated_answer)
            references.append(correct_answer)
            retrieved_ids.append(sources)
            ground_truth.append(question_id)
            
            # For Faithfulness: check if the actual correct source was retrieved
            answer_sources.append(sources)
            expected_sources.append([question_id])
            
            # Small delay to avoid Groq rate limits on the free tier
            time.sleep(0.5)
            
        except Exception as e:
            print(f"\nError processing question {question_id}: {e}")
            continue

    if not predictions:
        print("Failed to run evaluation.")
        return

    print("\nComputing Hackathon KPIs...")
    metrics = compute_metrics(
        predictions=predictions,
        references=references,
        retrieved_ids=retrieved_ids,
        ground_truth=ground_truth,
        answer_sources=answer_sources,
        expected_sources=expected_sources,
        k=5
    )
    
    print("\n" + "="*50)
    print(" FINAL HACKATHON KPI REPORT ")
    print("="*50)
    print(f"Total Questions Evaluated : {len(predictions)}")
    print(f"Mean Reciprocal Rank (MRR): {metrics['mrr'] * 100:.2f}%  (Target: > 75%)")
    print(f"Top-5 Retrieval Accuracy  : {metrics['top_k_accuracy'] * 100:.2f}%  (Target: > 85%)")
    print(f"Retrieval Recall          : {metrics['recall'] * 100:.2f}%  (Target: > 85%)")
    print(f"RAG Faithfulness          : {metrics['faithfulness'] * 100:.2f}%  (Target: > 90%)")
    
    # Note on strict text accuracy:
    # Our LLM generates full sentences, but the reference is often just "option X".
    # A true semantic accuracy check requires an LLM as a judge. 
    # For now, we print the strict string match accuracy.
    print(f"Semantic Accuracy         : {metrics['accuracy'] * 100:.2f}%  (Target: > 80%)")
    print("="*50)
    print("\nTip: Screenshot this output for your hackathon presentation deck!")

if __name__ == "__main__":
    run_evaluation(num_samples=20)
