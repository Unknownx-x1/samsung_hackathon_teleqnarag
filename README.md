# Telecom RAG Application

A starter Retrieval-Augmented Generation (RAG) framework for telecom Radio Access Network (RAN) tasks, including root cause analysis, anomaly detection, and domain-specific question answering.

## Features
- Telecom-specific retrieval pipeline using vector search
- Support for TeleQnA and O-RAN style dataset ingestion
- Lightweight embedding + FAISS retrieval
- Generative answer synthesis with source citations
- Evaluation metrics for MRR, top-k accuracy, recall, accuracy, and faithfulness

## Structure
- `telecom_rag/` — core package modules
- `app.py` — command-line interface for indexing and query
- `data/` — dataset placeholder and ingestion support
- `requirements.txt` — required Python packages

## Getting Started
1. Install dependencies:

```bash
pip install -r requirements.txt
```

2. Prepare datasets under `data/`.
   - `TeleQnA` is available at `data/teleqna/TeleQnA.json` (10,000 questions).
   - `O-RAN` sample logs and alarms at `data/oran/` (synthetic data).
   - `Simu5G` scenarios at `data/simu5g/sample_scenarios.json` (synthetic failure scenarios).

3. Build the retrieval index and query:

```bash
# Index TeleQnA dataset
python app.py --index data/teleqna/TeleQnA.json --source teleqna --save-index indexes/teleqna

# Index O-RAN logs and alarms
python app.py --index data/oran/ --source oran --save-index indexes/oran

# Index Simu5G scenarios
python app.py --index data/simu5g/sample_scenarios.json --source simu5g --save-index indexes/simu5g

# Query the system
python app.py --load-index indexes/teleqna --query "What causes handover failures in LTE networks?"
```

> Note: The generation model is configured to use `distilgpt2` for compatibility with the installed Transformers version.


## KPI Targets
- Mean Reciprocal Rank (MRR) > 75%
- Top-k Accuracy > 85%
- Accuracy > 80%
- Recall > 85%
- Faithfulness > 90%

## Notes
- This scaffold is designed for real-time feasibility using compact models and optimized retrieval.
- Use `sentence-transformers` `all-MiniLM-L6-v2` for efficient embedding.
- For production, replace the generation model or local index with a more capable telecom-specific model.
