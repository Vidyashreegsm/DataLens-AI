from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from io import BytesIO
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import json

app = FastAPI(title="DataLens AI API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

latest_cleaned = None
latest_report = None

def json_safe(value):
    if pd.isna(value):
        return None
    if isinstance(value, (np.integer,)): return int(value)
    if isinstance(value, (np.floating,)): return float(value)
    if isinstance(value, (np.bool_,)): return bool(value)
    return value

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "DataLens AI", "version": "1.0.0"}

@app.get("/api/sample")
def sample():
    df = pd.DataFrame({
        "customer_id": range(1001, 1021),
        "age": [24, 31, 29, 42, 35, 28, 51, 33, 26, 39, 45, 30, 37, 22, 41, 34, 29, 48, 32, 120],
        "monthly_spend": [120, 240, 180, 310, 220, 150, 450, 205, 130, 275, 390, 190, 260, 95, 330, 215, 175, 410, 230, 9999],
        "visits": [3, 7, 5, 9, 6, 4, 12, 6, 3, 8, 10, 5, 7, 2, 9, 6, 4, 11, 6, 50],
        "segment": ["New", "Loyal", "New", "Loyal", "Regular", "New", "Loyal", "Regular", "New", "Regular",
                    "Loyal", "New", "Regular", "New", "Loyal", "Regular", "New", "Loyal", "Regular", "VIP"],
        "satisfaction": [4, 5, 3, 4, 4, 3, 5, 4, 2, 4, 5, 3, 4, 2, 5, 4, 3, 5, 4, None]
    })
    return {"columns": list(df.columns), "rows": df.replace({np.nan: None}).to_dict(orient="records")}

@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...)):
    global latest_cleaned, latest_report
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Please upload a CSV file.")
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(400, "File is too large. Maximum size is 10 MB.")
    try:
        df = pd.read_csv(BytesIO(raw))
    except Exception as exc:
        raise HTTPException(400, f"Could not read CSV: {exc}")
    if df.empty or len(df.columns) == 0:
        raise HTTPException(400, "The CSV file is empty.")
    if len(df) > 100000:
        raise HTTPException(400, "Maximum supported size is 100,000 rows.")
    original_rows, original_cols = df.shape
    missing_total = int(df.isna().sum().sum())
    duplicate_count = int(df.duplicated().sum())
    missing_by_col = {str(k): int(v) for k, v in df.isna().sum().items()}
    columns = []
    numeric_cols = list(df.select_dtypes(include=np.number).columns)
    anomaly_indices = set()
    anomaly_scores = {}
    if len(numeric_cols) >= 1 and len(df) >= 8:
        numeric = df[numeric_cols].replace([np.inf, -np.inf], np.nan)
        numeric = numeric.fillna(numeric.median()).fillna(0)
        try:
            scaled = StandardScaler().fit_transform(numeric)
            model = IsolationForest(n_estimators=150, contamination="auto", random_state=42)
            preds = model.fit_predict(scaled)
            scores = -model.decision_function(scaled)
            anomaly_indices = set(np.where(preds == -1)[0].tolist())
            anomaly_scores = {str(i): round(float(scores[i]), 4) for i in range(len(scores))}
        except Exception:
            pass
    for col in df.columns:
        s = df[col]
        info = {
            "name": str(col),
            "dtype": str(s.dtype),
            "missing": int(s.isna().sum()),
            "missing_pct": round(float(s.isna().mean() * 100), 1),
            "unique": int(s.nunique(dropna=True)),
            "sample": [json_safe(x) for x in s.dropna().head(3).tolist()]
        }
        if pd.api.types.is_numeric_dtype(s):
            desc = s.describe()
            info["stats"] = {k: json_safe(v) for k, v in desc.items()}
        columns.append(info)
    missing_pct = (missing_total / max(original_rows * original_cols, 1)) * 100
    duplicate_pct = (duplicate_count / max(original_rows, 1)) * 100
    anomaly_pct = (len(anomaly_indices) / max(original_rows, 1)) * 100
    quality = max(0, min(100, round(100 - missing_pct * 0.65 - duplicate_pct * 0.8 - anomaly_pct * 0.35)))
    cleaned = df.drop_duplicates().copy()
    for col in cleaned.columns:
        if pd.api.types.is_numeric_dtype(cleaned[col]):
            cleaned[col] = cleaned[col].fillna(cleaned[col].median())
        else:
            mode = cleaned[col].mode(dropna=True)
            if len(mode):
                cleaned[col] = cleaned[col].fillna(mode.iloc[0])
            else:
                cleaned[col] = cleaned[col].fillna("Unknown")
    recommendations = []
    if missing_total:
        recommendations.append(f"Handle {missing_total:,} missing value(s) before downstream analysis.")
    if duplicate_count:
        recommendations.append(f"Review and remove {duplicate_count:,} duplicate row(s).")
    if anomaly_indices:
        recommendations.append(f"Inspect {len(anomaly_indices):,} potential anomalous row(s) flagged by Isolation Forest.")
    if not recommendations:
        recommendations.append("No major data quality issues detected. Your dataset looks ready for analysis.")
    if len(numeric_cols) == 0:
        recommendations.append("Add numeric fields if you want machine-learning anomaly detection.")
    latest_cleaned = cleaned
    latest_report = {"filename": file.filename, "rows": original_rows, "columns": original_cols}
    preview = df.head(8).replace({np.nan: None}).to_dict(orient="records")
    report = {
        "filename": file.filename,
        "shape": {"rows": original_rows, "columns": original_cols},
        "quality_score": quality,
        "metrics": {
            "missing_values": missing_total,
            "duplicate_rows": duplicate_count,
            "anomalies": len(anomaly_indices),
            "numeric_columns": len(numeric_cols)
        },
        "missing_by_column": missing_by_col,
        "columns": columns,
        "preview": preview,
        "anomaly_rows": sorted(list(anomaly_indices))[:100],
        "recommendations": recommendations,
        "cleaned_rows": len(cleaned)
    }
    return report

@app.get("/api/download-cleaned")
def download_cleaned():
    if latest_cleaned is None:
        raise HTTPException(404, "Analyze a CSV first.")
    buffer = BytesIO()
    latest_cleaned.to_csv(buffer, index=False)
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="datalens_cleaned.csv"'})
