import json
import os
from typing import List, Dict, Any

import pandas as pd


def _load_json_file(path: str) -> Any:
    with open(path, "r", encoding="utf-8", errors="ignore") as stream:
        text = stream.read().strip()
    if not text:
        return []

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        documents = []
        for line in text.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                documents.append(json.loads(line))
            except json.JSONDecodeError:
                continue
        return documents


def _normalize_json_data(data: Any) -> List[Dict[str, str]]:
    if isinstance(data, dict):
        return [data]
    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]
    raise ValueError("Unsupported JSON structure: expected object or array of objects")


def load_teleqna_dataset(path: str) -> List[Dict[str, str]]:
    """Load TeleQnA-style dataset from JSON, CSV, or extracted text."""
    if os.path.isdir(path):
        candidate = None
        for filename in ["TeleQnA.json", "TeleQnA.txt"]:
            full_path = os.path.join(path, filename)
            if os.path.isfile(full_path):
                candidate = full_path
                break
        if candidate is None:
            raise FileNotFoundError("TeleQnA dataset file not found in directory")
        path = candidate

    if path.endswith(".json"):
        data = _normalize_json_data(_load_json_file(path))
        return data

    if path.endswith(".txt"):
        data = _load_json_file(path)
        if isinstance(data, dict):
            # Convert dict-of-questions to list
            return [{"id": key, **item} for key, item in data.items() if isinstance(item, dict)]
        return _normalize_json_data(data)

    if path.endswith(".csv"):
        df = pd.read_csv(path)
        return df.to_dict(orient="records")

    raise ValueError("Unsupported TeleQnA dataset format: use .json, .txt, or .csv")


def load_oran_dataset(path: str) -> List[Dict[str, str]]:
    """Load O-RAN log/alarm data from a directory or JSON/text file."""
    documents = []
    if os.path.isdir(path):
        for filename in sorted(os.listdir(path)):
            full_path = os.path.join(path, filename)
            if not os.path.isfile(full_path):
                continue
            if full_path.endswith(".json"):
                for item in _normalize_json_data(_load_json_file(full_path)):
                    text_parts = []
                    if "message" in item:
                        text_parts.append(f"Message: {item['message']}")
                    if "description" in item:
                        text_parts.append(f"Description: {item['description']}")
                    if "kpi" in item:
                        text_parts.append(f"KPIs: {json.dumps(item['kpi'])}")
                    if "metrics" in item:
                        text_parts.append(f"Metrics: {json.dumps(item['metrics'])}")
                    if "failure_events" in item and item["failure_events"]:
                        for event in item["failure_events"]:
                            text_parts.append(f"Failure: {event.get('description', '')}")

                    documents.append({
                        "source": f"{filename}:{item.get('id', 'unknown')}",
                        "text": " | ".join(text_parts)
                    })
            elif full_path.endswith((".txt", ".log")):
                with open(full_path, "r", encoding="utf-8", errors="ignore") as stream:
                    documents.append({"source": filename, "text": stream.read()})
        return documents

    if os.path.isfile(path):
        if path.endswith(".json"):
            documents = []
            for item in _normalize_json_data(_load_json_file(path)):
                text_parts = []
                if "message" in item:
                    text_parts.append(f"Message: {item['message']}")
                if "description" in item:
                    text_parts.append(f"Description: {item['description']}")
                if "kpi" in item:
                    text_parts.append(f"KPIs: {json.dumps(item['kpi'])}")
                if "metrics" in item:
                    text_parts.append(f"Metrics: {json.dumps(item['metrics'])}")
                if "failure_events" in item and item["failure_events"]:
                    for event in item["failure_events"]:
                        text_parts.append(f"Failure: {event.get('description', '')}")

                documents.append({"source": os.path.basename(path), "text": " | ".join(text_parts)})
            return documents
        with open(path, "r", encoding="utf-8", errors="ignore") as stream:
            return [{"source": os.path.basename(path), "text": stream.read()}]

    raise FileNotFoundError(f"O-RAN dataset path not found: {path}")


def load_simu5g_dataset(path: str) -> List[Dict[str, str]]:
    """Load Simu5G scenario data from JSON file."""
    if not os.path.isfile(path):
        raise FileNotFoundError(f"Simu5G dataset path not found: {path}")
    
    with open(path, "r", encoding="utf-8") as stream:
        data = json.load(stream)
    
    documents = []
    for item in data:
        # Convert scenario data to readable text
        text_parts = [
            f"Scenario: {item.get('description', '')}",
            f"Duration: {item.get('duration_seconds', 0)} seconds",
            f"UE Count: {item.get('ue_count', 0)}, Cell Count: {item.get('cell_count', 0)}"
        ]
        
        if "metrics" in item:
            metrics_text = ", ".join([f"{k}: {v}" for k, v in item["metrics"].items()])
            text_parts.append(f"Metrics: {metrics_text}")
        
        if "failure_events" in item and item["failure_events"]:
            for event in item["failure_events"]:
                text_parts.append(f"Failure Event: {event.get('description', '')} (Cause: {event.get('root_cause', '')})")
        
        documents.append({
            "source": f"simu5g:{item.get('scenario_id', 'unknown')}",
            "text": " | ".join(text_parts)
        })
    
    return documents


def build_corpus(items: List[Dict[str, str]], text_key: str = "text") -> List[Dict[str, str]]:
    """Normalize dataset items into the retrieval corpus format."""
    corpus = []
    for item in items:
        if text_key in item and item[text_key]:
            document = {
                "source": item.get("source", item.get("id", "unknown")),
                "text": str(item[text_key]).strip(),
            }
            if "answer" in item and item["answer"]:
                document["answer"] = str(item["answer"]).strip()
            corpus.append(document)
    return corpus
