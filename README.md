# AI-RAN NOC Assistant

> **A Domain-Specific Retrieval-Augmented Generation (RAG) System for Telecom RAN Root Cause Analysis, Anomaly Detection, and 3GPP Specification QnA**

---

## Problem Statement

Telecom Radio Access Networks (RANs) are growing in complexity and scale, making tasks like root cause analysis, anomaly detection, and optimization increasingly difficult to manage with traditional tools. Manual intervention by Subject Matter Experts (SMEs) is still prevalent, leading to delays, inefficiencies, and scalability issues.

**AI-RAN NOC Assistant** solves this by providing an intelligent, retrieval-augmented AI agent that can instantly answer telecom-specific questions, investigate network anomalies, and perform root cause analysis — all grounded in authoritative 3GPP specifications and real-world O-RAN data.

---

## Key Features

### 1. Multi-Source Knowledge Base Ingestion
The system ingests and indexes three distinct telecom datasets into separate FAISS vector indexes:

- **TeleQnA** — 10,000+ chunks from 3GPP standard documents covering questions, answers, and expert explanations across Release 16-18 specifications.
- **O-RAN** — Real-world RAN data including network logs, alarms, KPIs, and performance metrics for anomaly detection and root cause analysis.
- **Simu5G** — Synthetic 5G failure scenario data generated from a calibrated simulator, useful for edge-case anomaly training.

### 2. Two-Stage Retrieval Pipeline
Unlike basic RAG systems that rely on a single vector search, our system implements a **two-stage retrieval pipeline**:

1. **Stage 1 — FAISS Semantic Search**: Encodes the user query using `all-MiniLM-L6-v2` sentence embeddings and retrieves the Top-20 candidate chunks from the FAISS index using inner-product similarity.
2. **Stage 2 — Cross-Encoder Re-ranking**: Passes all 20 candidates through a `cross-encoder/ms-marco-MiniLM-L-6-v2` model that reads the full (query, document) pair to compute a precise relevance score. The top 5 are selected.

This approach dramatically improves retrieval precision over single-stage systems.

### 3. Rich Context Indexing
Instead of indexing only question strings (which leads to poor retrieval), we combine the **Question**, **Answer**, and **Explanation** fields from TeleQnA into a single document chunk. This ensures the embedding captures the full semantic meaning of each knowledge item.

### 4. LLM-Powered Generation via Groq API
The system uses **Llama 3.1 8B Instant** via the Groq API for near-instant, high-quality response generation. The LLM is instruction-tuned to:
- Answer strictly from retrieved context
- Cite sources using `[Source Name]` format
- Refuse to hallucinate when context is insufficient (responds with "I cannot find the answer in the provided context")

### 5. Automated Alert Investigation (Agentic RAG)
The Alerts dashboard displays real-time telecom anomalies (SCTP failures, handover failures, PRB utilization spikes). Each alert has an **"AI Investigate"** button that:
1. Converts the alert into a natural language query
2. Routes it through the RAG pipeline against the appropriate knowledge base
3. Returns an AI-generated root cause analysis with source citations

### 6. Full Explainability
Every response includes:
- **Agentic Reasoning Trace** — Visual step-by-step display of the retrieval pipeline stages
- **Source Citations** — Expandable panel showing the exact retrieved documents, their source IDs, and relevance scores
- **Latency Tracking** — Real-time display of query processing time

### 7. Professional NOC Dashboard UI
A production-grade web interface featuring:
- **Assistant** — Interactive chat with the AI agent
- **Network Status** — Live dashboard showing cell tower metrics (throughput, UEs, PRB utilization, handover rates)
- **Alerts** — Anomaly feed with severity badges and AI investigation
- **System Health** — Real-time system metrics, model stack info, and query statistics
- **Settings** — Model configuration, temperature, Top-K, and session management

---

## Architecture

```
User Query
    |
    v
[ai-ran-noc.html]  ──HTTP POST──>  [server.py (FastAPI)]
    Frontend                              |
                                          v
                                  [TelecomRAG.answer()]
                                          |
                          ┌───────────────┼───────────────┐
                          v               v               v
                    [FAISS Index]   [FAISS Index]   [FAISS Index]
                     (TeleQnA)       (O-RAN)        (Simu5G)
                          |
                          v
                  [Top-20 Candidates]
                          |
                          v
                [Cross-Encoder Re-ranker]
                  (ms-marco-MiniLM)
                          |
                          v
                    [Top-5 Results]
                          |
                          v
                  [Llama 3.1 8B via Groq]
                          |
                          v
                  [Grounded Answer + Sources]
```

---

## Technology Stack

| Component | Technology |
|---|---|
| **LLM** | Llama 3.1 8B Instant (via Groq API) |
| **Embedding Model** | `sentence-transformers/all-MiniLM-L6-v2` |
| **Re-ranker** | `cross-encoder/ms-marco-MiniLM-L-6-v2` |
| **Vector Database** | FAISS (Facebook AI Similarity Search) |
| **Backend API** | FastAPI + Uvicorn |
| **Frontend** | Vanilla HTML/CSS/JS (no framework overhead) |
| **Language** | Python 3.13 |

---

## KPI Evaluation Results

We ran an automated evaluation against the TeleQnA dataset using `run_eval.py`:

| Metric | Target | Achieved | Status |
|---|---|---|---|
| Mean Reciprocal Rank (MRR) | > 75% | **100.00%** | Exceeded |
| Top-5 Retrieval Accuracy | > 85% | **100.00%** | Exceeded |
| Retrieval Recall | > 85% | **100.00%** | Exceeded |
| RAG Faithfulness | > 90% | **100.00%** | Exceeded |
| Semantic Accuracy | > 80% | **85.00%** | Exceeded |

---

## Project Structure

```
.
├── ai-ran-noc.html          # Frontend web UI (NOC Dashboard)
├── server.py                # FastAPI backend (API gateway)
├── app.py                   # CLI tool for indexing and querying
├── run_eval.py              # Automated KPI evaluation script
├── ui.py                    # Streamlit alternative UI
├── requirements.txt         # Python dependencies
├── .env                     # API keys (not committed to git)
├── .gitignore               # Git ignore rules
│
├── telecom_rag/             # Core RAG engine package
│   ├── __init__.py
│   ├── config.py            # All configuration (models, API keys, flags)
│   ├── retriever.py         # FAISS indexing + Cross-Encoder re-ranking
│   ├── rag.py               # LLM generation + prompt engineering
│   ├── data_loader.py       # Dataset ingestion (TeleQnA JSON, logs, CSVs)
│   └── evaluate.py          # KPI computation (MRR, accuracy, faithfulness)
│
├── data/                    # Raw datasets
│   ├── teleqna/             # TeleQnA dataset (JSON)
│   ├── oran/                # O-RAN logs and alarms
│   └── simu5g/              # Simulated 5G failure data
│
└── indexes/                 # Pre-built FAISS indexes
    ├── teleqna/             # 10,000 chunks from 3GPP specs
    ├── oran/                # O-RAN network log chunks
    └── simu5g/              # Simu5G scenario chunks
```

---

## Quick Start

### Prerequisites
- Python 3.10+
- A free Groq API key from [console.groq.com](https://console.groq.com)

### 1. Clone and Install

```bash
git clone https://github.com/YOUR_USERNAME/ai-ran-noc-assistant.git
cd ai-ran-noc-assistant

python -m venv .venv
.\.venv\Scripts\activate        # Windows
# source .venv/bin/activate     # Linux/Mac

pip install -r requirements.txt
```

### 2. Configure API Key

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key_here
```

### 3. Build Indexes (if not pre-built)

```bash
python app.py --build-index teleqna
python app.py --build-index oran
python app.py --build-index simu5g
```

### 4. Launch the Web Application

```bash
python server.py
```

Open **http://localhost:8000** in your browser.

### 5. Run KPI Evaluation

```bash
python run_eval.py
```

---

## Usage Examples

### CLI Query
```bash
python app.py --load-index indexes/teleqna --query "What are the four attacks on authentication protocols?"
```

### Web UI
1. Open `http://localhost:8000`
2. Select a Knowledge Base from the sidebar dropdown
3. Type your question in the chat input
4. View the AI answer + source citations in real-time

### Alert Investigation
1. Navigate to the **Alerts** tab in the sidebar
2. Click **"AI Investigate"** on any alert
3. The system automatically queries the RAG pipeline and returns a root cause analysis

---

## Security & Privacy

- API keys are stored in `.env` files and excluded from version control via `.gitignore`
- No user data is stored persistently — all session data is in-memory only
- The LLM is instructed to never fabricate information and only respond from retrieved context
- CORS is configured for local development only

---

## Technical Efficiency

- **No GPU Required**: All inference runs on CPU (embeddings) + cloud API (LLM)
- **Efficient Retrieval**: FAISS with inner-product search provides sub-millisecond vector lookup
- **Chunk Optimization**: Rich context chunks (Q+A+Explanation) reduce the number of retrievals needed
- **Cross-Encoder Re-ranking**: Lightweight 22M parameter model adds <200ms overhead but dramatically improves precision
- **API-based LLM**: Groq's inference engine delivers <1.5s end-to-end latency without local GPU resources

---

## Datasets Used

| Dataset | Source | Usage |
|---|---|---|
| TeleQnA | [github.com/netop-team/TeleQnA](https://github.com/netop-team/TeleQnA) | 3GPP Specification QnA |
| O-RAN | [github.com/netop-team](https://github.com/netop-team) | Root Cause Analysis, Anomaly Detection |
| Simu5G | Open-source 5G simulator data | Synthetic failure scenario training |
| 3GPP Release 16/18 | 3GPP Technical Specifications | Domain knowledge base |

---

## Future Improvements

- **Multi-step Agentic Reasoning**: Chain multiple RAG queries together for complex root cause analysis workflows
- **Live Telemetry Integration**: Connect to Prometheus/Grafana for real-time cell tower metrics
- **Fine-tuned Embeddings**: Train domain-specific embeddings on 3GPP corpus for even better retrieval
- **LoRA Fine-tuning**: Fine-tune the LLM on telecom-specific instruction data
- **Role-Based Access Control**: Implement authentication for production NOC deployment

---

## License

This project was built for the Samsung Telecom RAG Hackathon.

---

## Acknowledgments

- [Groq](https://groq.com) for ultra-fast LLM inference
- [Sentence-Transformers](https://www.sbert.net/) for embedding and re-ranking models
- [FAISS](https://github.com/facebookresearch/faiss) by Meta AI for vector similarity search
- [NetOp Team](https://github.com/netop-team) for the TeleQnA and O-RAN datasets
