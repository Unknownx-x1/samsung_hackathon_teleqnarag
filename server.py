from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import os
import time
import json
import random

from telecom_rag.retriever import TelecomRetriever
from telecom_rag.rag import TelecomRAG
from telecom_rag.config import API_MODEL, EMBEDDING_MODEL, RERANKER_MODEL, USE_RERANKER

app = FastAPI(title="Telecom RAG API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Cache ──
rag_cache = {}
query_history = []  # Store all queries for history/export
alerts_log = []     # Store generated alerts

def get_rag_system(index_name: str):
    if index_name in rag_cache:
        return rag_cache[index_name]
    index_path = f"indexes/{index_name}"
    if not os.path.exists(index_path):
        raise HTTPException(status_code=404, detail=f"Knowledge base '{index_name}' not found.")
    retriever = TelecomRetriever()
    retriever.load(index_path)
    rag = TelecomRAG(retriever)
    rag_cache[index_name] = rag
    return rag

# ── Request Models ──
class ChatRequest(BaseModel):
    query: str
    knowledge_base: str = "teleqna"

class SettingsRequest(BaseModel):
    temperature: float = 0.0
    top_k: int = 5
    max_tokens: int = 128

# ── Endpoints ──

@app.get("/")
async def serve_frontend():
    return FileResponse("ai-ran-noc.html")

@app.post("/api/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        start = time.time()
        rag = get_rag_system(request.knowledge_base)
        result = rag.answer(request.query)
        latency = round(time.time() - start, 2)

        entry = {
            "id": len(query_history) + 1,
            "query": request.query,
            "answer": result["answer"],
            "sources": result["retrieval"],
            "knowledge_base": request.knowledge_base,
            "latency": latency,
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        }
        query_history.append(entry)

        return {
            "answer": result["answer"],
            "sources": result["retrieval"],
            "latency": latency
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/indexes")
async def list_indexes():
    """List all available knowledge base indexes."""
    indexes = []
    if os.path.exists("indexes"):
        for d in os.listdir("indexes"):
            idx_path = os.path.join("indexes", d)
            if os.path.isdir(idx_path) and os.path.exists(os.path.join(idx_path, "telecom_faiss.index")):
                corpus_path = os.path.join(idx_path, "corpus.txt")
                doc_count = 0
                if os.path.exists(corpus_path):
                    with open(corpus_path, "r", encoding="utf-8") as f:
                        doc_count = f.read().count("---")
                indexes.append({"name": d, "documents": doc_count})
    return {"indexes": indexes}

@app.get("/api/network-status")
async def network_status():
    """Simulated live network status for the NOC dashboard."""
    cells = []
    cell_names = ["gNB-001-A", "gNB-001-B", "gNB-002-A", "gNB-002-B", "gNB-003-A", "eNB-Legacy-01"]
    statuses = ["Operational", "Operational", "Operational", "Operational", "Degraded", "Operational"]
    for i, name in enumerate(cell_names):
        cells.append({
            "name": name,
            "status": statuses[i],
            "throughput_mbps": round(random.uniform(80, 450), 1),
            "connected_ues": random.randint(20, 500),
            "prb_utilization": round(random.uniform(15, 95), 1),
            "handover_success_rate": round(random.uniform(92, 100), 2),
            "latency_ms": round(random.uniform(1, 15), 1),
        })
    return {
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "total_cells": len(cells),
        "active_cells": sum(1 for c in cells if c["status"] == "Operational"),
        "total_ues": sum(c["connected_ues"] for c in cells),
        "avg_throughput": round(sum(c["throughput_mbps"] for c in cells) / len(cells), 1),
        "cells": cells
    }

@app.get("/api/alerts")
async def get_alerts():
    """Return telecom alerts/anomalies."""
    static_alerts = [
        {"id": 1, "severity": "critical", "title": "SCTP Association Failure", "source": "eNodeB_001", "message": "SCTP association failure detected. Multiple retransmissions. Connection setup failures: 5", "timestamp": "2026-05-10 17:42:11", "status": "active"},
        {"id": 2, "severity": "warning",  "title": "High PRB Utilization", "source": "gNB-003-A", "message": "Physical Resource Block utilization exceeded 90% threshold for 15 minutes.", "timestamp": "2026-05-10 17:38:05", "status": "active"},
        {"id": 3, "severity": "critical", "title": "UE Handover Failure", "source": "gNB-001-B", "message": "UE handover failure. Cause: Radio link failure. RRC connection setup time: 120ms, BLER: 2.5%", "timestamp": "2026-05-10 17:35:22", "status": "active"},
        {"id": 4, "severity": "info",     "title": "Firmware Update Available", "source": "gNB-002-A", "message": "New O-RAN firmware v3.2.1 available for deployment.", "timestamp": "2026-05-10 17:20:00", "status": "acknowledged"},
        {"id": 5, "severity": "warning",  "title": "Throughput Degradation", "source": "gNB-002-B", "message": "Downlink throughput dropped below 100 Mbps baseline. Possible interference detected.", "timestamp": "2026-05-10 17:15:33", "status": "active"},
    ]
    return {"alerts": static_alerts, "total": len(static_alerts), "critical": 2, "warning": 2, "info": 1}

@app.get("/api/system-health")
async def system_health():
    """Return system health metrics."""
    loaded_kbs = list(rag_cache.keys())
    return {
        "status": "healthy",
        "uptime_seconds": int(time.time() - app_start_time),
        "queries_processed": len(query_history),
        "avg_latency": round(sum(q["latency"] for q in query_history) / max(1, len(query_history)), 2),
        "loaded_knowledge_bases": loaded_kbs,
        "model": {
            "llm": API_MODEL,
            "embedder": EMBEDDING_MODEL,
            "reranker": RERANKER_MODEL if USE_RERANKER else "disabled",
            "reranker_enabled": USE_RERANKER
        },
        "memory": {
            "cached_indexes": len(rag_cache),
        }
    }

@app.get("/api/history")
async def get_history():
    """Return all past queries for this session."""
    return {"history": list(reversed(query_history)), "total": len(query_history)}

@app.post("/api/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: int):
    return {"status": "acknowledged", "alert_id": alert_id}

@app.post("/api/alerts/{alert_id}/investigate")
async def investigate_alert(alert_id: int):
    """Use the RAG to investigate an alert automatically."""
    alert_map = {
        1: "What causes SCTP association failure with eNodeB?",
        2: "What causes high PRB utilization in 5G NR?",
        3: "What causes UE handover failure due to radio link failure?",
        4: "What is O-RAN firmware update process?",
        5: "What causes throughput degradation in 5G downlink?",
    }
    query = alert_map.get(alert_id, f"Investigate alert {alert_id}")
    
    # Try oran first, fallback to teleqna
    kb = "oran" if os.path.exists("indexes/oran") else "teleqna"
    try:
        rag = get_rag_system(kb)
        result = rag.answer(query)
        return {"alert_id": alert_id, "investigation": result["answer"], "sources": result["retrieval"], "knowledge_base": kb}
    except Exception as e:
        return {"alert_id": alert_id, "investigation": f"Investigation failed: {str(e)}", "sources": [], "knowledge_base": kb}

@app.get("/api/export")
async def export_session():
    """Export the full session as JSON for download."""
    return {
        "exported_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "total_queries": len(query_history),
        "queries": query_history
    }

app_start_time = time.time()

if __name__ == "__main__":
    import uvicorn
    print("Starting Telecom RAG API Server on http://localhost:8000")
    print("Open http://localhost:8000 in your browser to use the app!")
    uvicorn.run(app, host="0.0.0.0", port=8000)
