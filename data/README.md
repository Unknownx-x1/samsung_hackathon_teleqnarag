# Telecom Datasets

This directory contains telecom datasets for training and evaluating the RAG system.

## Available Datasets

### TeleQnA Dataset
- **Location**: `data/teleqna/TeleQnA.json`
- **Format**: JSON array of 10,000 multiple-choice questions
- **Categories**: Lexicon, Research overview, Research publications, Standards overview, Standards specifications
- **Use case**: Domain-specific question answering and knowledge assessment

### O-RAN Sample Data
- **Location**: `data/oran/`
- **Files**:
  - `sample_logs.json` - Synthetic RAN logs with KPIs and performance metrics
  - `sample_alarms.json` - Synthetic alarm data with severity levels and root causes
- **Use case**: Anomaly detection, root cause analysis, log analysis

### Simu5G Sample Data
- **Location**: `data/simu5g/sample_scenarios.json`
- **Format**: JSON array of simulated network scenarios
- **Scenarios**: Baseline, congestion, radio failure, transport failure, hardware failure
- **Use case**: Synthetic failure scenario training and validation

## Dataset Structure Examples

### TeleQnA Item
```json
{
  "id": "question 0",
  "question": "What is the purpose of the Nmfaf_3daDataManagement_Deconfigure service operation?",
  "option 1": "To configure the MFAF to map data...",
  "option 2": "To configure the MFAF to stop mapping data...",
  "answer": "option 2: To configure the MFAF to stop mapping data...",
  "explanation": "The Nmfaf_3daDataManagement_Deconfigure service operation...",
  "category": "Standards specifications"
}
```

### O-RAN Log Item
```json
{
  "id": "log_001",
  "timestamp": "2024-01-15T10:30:00Z",
  "source": "eNodeB_001",
  "level": "WARNING",
  "message": "High latency detected on S1 interface. Average RTT: 45ms",
  "kpi": {
    "latency": 45,
    "throughput": 85.2,
    "packet_loss": 0.1
  },
  "category": "network_performance"
}
```

### Simu5G Scenario Item
```json
{
  "scenario_id": "sim_001",
  "description": "Normal network operation baseline",
  "duration_seconds": 3600,
  "ue_count": 100,
  "metrics": {
    "average_throughput_mbps": 45.2,
    "latency_ms": 12.5,
    "packet_loss_percent": 0.02
  },
  "failure_events": [],
  "category": "baseline"
}
```
