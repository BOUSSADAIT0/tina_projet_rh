"""
DAG : ingestion rh_oltp → Lake + raw relationnel → trigger dbt
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg2
import psycopg2.extras
from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.operators.trigger_dagrun import TriggerDagRunOperator

LAKE_ROOT = Path("/lake")

OLTP = dict(
    host=os.environ.get("OLTP_HOST", os.environ.get("DWH_HOST", "dwh-postgres")),
    port=int(os.environ.get("OLTP_PORT", os.environ.get("DWH_PORT", "5432"))),
    user=os.environ.get("OLTP_USER", os.environ.get("DWH_USER", "rh_dwh")),
    password=os.environ.get("OLTP_PASSWORD", os.environ.get("DWH_PASSWORD", "rh_dwh_dev")),
    dbname=os.environ.get("OLTP_DB", "rh_oltp"),
)

DWH = dict(
    host=os.environ.get("DWH_HOST", "dwh-postgres"),
    port=int(os.environ.get("DWH_PORT", "5432")),
    user=os.environ.get("DWH_USER", "rh_dwh"),
    password=os.environ.get("DWH_PASSWORD", "rh_dwh_dev"),
    dbname=os.environ.get("DWH_DB", "rh_warehouse"),
)

ETAPE_KEYS = [
    "DOSSIER_OUVERT", "ANNONCE_FT", "ATF", "DOSSIER_MINISTERE_AT", "AT_DEPOSEE",
    "RELANCE_1", "RELANCE_2", "AT_VALIDEE", "VALIDATION_VISA", "VISA_ACCORDE", "TITRE_SEJOUR",
]


def _fmt_date(val):
    if val is None:
        return None
    return val.isoformat()[:10] if hasattr(val, "isoformat") else str(val)[:10]


def _fmt_iso(val):
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    return str(val)


def _build_titre_from_docs(docs):
    titre = next((d for d in docs if d["doc_key"] == "TITRE_SEJOUR"), None)
    return {
        "numero": (titre or {}).get("doc_numero") or "",
        "type": (titre or {}).get("doc_type") or "",
        "dateDelivrance": _fmt_date((titre or {}).get("date_delivrance")),
        "dateExpiration": _fmt_date((titre or {}).get("date_expiration")),
    }


def fetch_employees_from_oltp():
    conn = psycopg2.connect(**OLTP)
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM employees ORDER BY id")
            employees_raw = cur.fetchall()
            employees = []

            for emp in employees_raw:
                cur.execute("SELECT * FROM workflow_steps WHERE employee_id = %s", (emp["id"],))
                steps = {r["step_key"]: r for r in cur.fetchall()}
                etapes = {
                    key: {
                        "done": bool(steps.get(key, {}).get("done")),
                        "doneAt": _fmt_iso(steps.get(key, {}).get("done_at")),
                        "commentaire": steps.get(key, {}).get("commentaire") or "",
                        "lien": steps.get(key, {}).get("lien") or "",
                    }
                    for key in ETAPE_KEYS
                }

                record = {
                    "id": emp["id"],
                    "nom": emp["nom"],
                    "prenom": emp["prenom"],
                    "poste": emp["poste"],
                    "job_id": emp.get("job_id"),
                    "department_id": emp.get("department_id"),
                    "nationalite": emp["nationalite"],
                    "dateNaissance": _fmt_date(emp["date_naissance"]),
                    "etapeCourante": emp["etape_courante"],
                    "status": emp.get("status"),
                    "etapes": etapes,
                    "createdAt": _fmt_iso(emp["created_at"]),
                    "updatedAt": _fmt_iso(emp["updated_at"]),
                }

                cur.execute("SELECT * FROM titulaires WHERE employee_id = %s", (emp["id"],))
                t_row = cur.fetchone()
                if t_row:
                    cur.execute(
                        "SELECT * FROM titulaire_documents WHERE employee_id = %s ORDER BY doc_key",
                        (emp["id"],),
                    )
                    docs = cur.fetchall()
                    record["titulaire"] = {
                        "dateEmbauche": _fmt_date(t_row["date_embauche"]),
                        "typeContrat": t_row["type_contrat"],
                        "photo": t_row["photo"],
                        "permisRequis": t_row["permis_requis"],
                        "titreSejour": _build_titre_from_docs(docs),
                        "documents": [
                            {
                                "key": d["doc_key"],
                                "label": d["label"],
                                "dateDelivrance": _fmt_date(d["date_delivrance"]),
                                "dateExpiration": _fmt_date(d["date_expiration"]),
                                "fichier": d["fichier"],
                            }
                            for d in docs
                        ],
                        "initializedAt": _fmt_iso(t_row["initialized_at"]),
                    }

                employees.append(record)

            exported_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
            return {
                "exportVersion": "1.1",
                "exportedAt": exported_at,
                "source": "postgresql",
                "employeeCount": len(employees),
                "employees": employees,
            }
    finally:
        conn.close()


def sync_raw_relational(ingest_date: str, payload: dict):
    oltp_conn = psycopg2.connect(**OLTP)
    dwh_conn = psycopg2.connect(**DWH)
    try:
        with oltp_conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as ocur, dwh_conn.cursor() as dcur:
            dcur.execute("DELETE FROM raw.oltp_workflow_steps WHERE ingest_date = %s", (ingest_date,))
            dcur.execute("DELETE FROM raw.oltp_titulaire_documents WHERE ingest_date = %s", (ingest_date,))
            dcur.execute("DELETE FROM raw.oltp_dossier_files WHERE ingest_date = %s", (ingest_date,))
            dcur.execute("DELETE FROM raw.oltp_dossier_categories WHERE ingest_date = %s", (ingest_date,))
            dcur.execute("DELETE FROM raw.oltp_employees WHERE ingest_date = %s", (ingest_date,))

            ocur.execute("SELECT * FROM employees ORDER BY id")
            for emp in ocur.fetchall():
                dcur.execute(
                    """
                    INSERT INTO raw.oltp_employees (
                        id, nom, prenom, poste, job_id, department_id, nationalite,
                        date_naissance, gender, status, etape_courante, hire_date,
                        termination_date, dossier_status, created_at, updated_at, ingest_date
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        emp["id"], emp["nom"], emp["prenom"], emp["poste"], emp.get("job_id"),
                        emp.get("department_id"), emp["nationalite"], emp["date_naissance"],
                        emp.get("gender"), emp.get("status"), emp["etape_courante"],
                        emp.get("hire_date"), emp.get("termination_date"), emp.get("dossier_status"),
                        emp["created_at"], emp["updated_at"], ingest_date,
                    ),
                )

            ocur.execute("SELECT * FROM workflow_steps")
            for step in ocur.fetchall():
                dcur.execute(
                    """
                    INSERT INTO raw.oltp_workflow_steps
                        (employee_id, step_key, done, done_at, commentaire, lien, ingest_date)
                    VALUES (%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        step["employee_id"], step["step_key"], step["done"], step["done_at"],
                        step["commentaire"], step["lien"], ingest_date,
                    ),
                )

            ocur.execute("SELECT * FROM titulaire_documents")
            for doc in ocur.fetchall():
                dcur.execute(
                    """
                    INSERT INTO raw.oltp_titulaire_documents
                        (employee_id, doc_key, label, doc_numero, doc_type,
                         date_delivrance, date_expiration, fichier, is_custom, ingest_date)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        doc["employee_id"], doc["doc_key"], doc["label"], doc.get("doc_numero"),
                        doc.get("doc_type"), doc["date_delivrance"], doc["date_expiration"],
                        doc["fichier"], doc["is_custom"], ingest_date,
                    ),
                )

            try:
                ocur.execute("SELECT * FROM ref_dossier_categories ORDER BY sort_order")
                for cat in ocur.fetchall():
                    dcur.execute(
                        """
                        INSERT INTO raw.oltp_dossier_categories
                            (category_key, label, category_group, has_expiry_alert, icon,
                             maps_to_doc_key, sort_order, ingest_date)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                        """,
                        (
                            cat["category_key"], cat["label"], cat["category_group"],
                            cat["has_expiry_alert"], cat.get("icon"), cat.get("maps_to_doc_key"),
                            cat.get("sort_order"), ingest_date,
                        ),
                    )

                ocur.execute("SELECT * FROM employee_dossier_files ORDER BY id")
                for f in ocur.fetchall():
                    dcur.execute(
                        """
                        INSERT INTO raw.oltp_dossier_files
                            (id, employee_id, category_key, filename, date_delivrance,
                             date_expiration, uploaded_at, ingest_date)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                        """,
                        (
                            f["id"], f["employee_id"], f["category_key"], f["filename"],
                            f.get("date_delivrance"), f.get("date_expiration"),
                            f.get("uploaded_at"), ingest_date,
                        ),
                    )
            except psycopg2.Error:
                pass

        dwh_conn.commit()
    finally:
        oltp_conn.close()
        dwh_conn.close()


def ingest_employees(**context):
    ingest_date = context["ds"]
    bronze_dir = LAKE_ROOT / "bronze" / "employees" / f"ingest_date={ingest_date}"
    bronze_dir.mkdir(parents=True, exist_ok=True)
    bronze_file = bronze_dir / "data.json"

    payload = fetch_employees_from_oltp()
    bronze_file.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    silver_dir = LAKE_ROOT / "silver" / "employees"
    silver_dir.mkdir(parents=True, exist_ok=True)
    (silver_dir / f"employees_{ingest_date}.json").write_text(
        json.dumps(payload.get("employees", []), ensure_ascii=False), encoding="utf-8",
    )

    sync_raw_relational(ingest_date, payload)

    conn = psycopg2.connect(**DWH)
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO raw.employees_snapshot
                    (ingest_date, exported_at, export_version, employee_count, payload)
                VALUES (%s, %s, %s, %s, %s::jsonb)
                """,
                (
                    ingest_date,
                    payload.get("exportedAt"),
                    payload.get("exportVersion"),
                    payload.get("employeeCount", 0),
                    json.dumps(payload),
                ),
            )
        conn.commit()
    finally:
        conn.close()

    return str(bronze_file)


default_args = {
    "owner": "rh-data",
    "depends_on_past": False,
    "retries": 1,
    "retry_delay": timedelta(minutes=5),
}

with DAG(
    dag_id="ingest_oltp",
    default_args=default_args,
    description="Ingestion rh_oltp → Lake + raw relationnel → dbt",
    schedule_interval="@daily",
    start_date=datetime(2025, 1, 1),
    catchup=False,
    tags=["rh", "ingestion"],
) as dag:
    ingest = PythonOperator(task_id="ingest_employees", python_callable=ingest_employees)
    trigger_dbt = TriggerDagRunOperator(task_id="trigger_run_dbt", trigger_dag_id="run_dbt")
    ingest >> trigger_dbt
