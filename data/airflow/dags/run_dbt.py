"""
DAG : exécution dbt (seeds + run + test)
"""
from __future__ import annotations

import os
import subprocess
from datetime import datetime, timedelta

from airflow import DAG
from airflow.operators.bash import BashOperator

DBT_DIR = "/opt/airflow/dbt"
DWH_ENV = {
    "DWH_HOST": os.environ.get("DWH_HOST", "dwh-postgres"),
    "DWH_PORT": os.environ.get("DWH_PORT", "5432"),
    "DWH_USER": os.environ.get("DWH_USER", "rh_dwh"),
    "DWH_PASSWORD": os.environ.get("DWH_PASSWORD", "rh_dwh_dev"),
    "DWH_DB": os.environ.get("DWH_DB", "rh_warehouse"),
}


def env_prefix():
    return " ".join(f'{k}="{v}"' for k, v in DWH_ENV.items())


with DAG(
    dag_id="run_dbt",
    default_args={
        "owner": "rh-data",
        "retries": 1,
        "retry_delay": timedelta(minutes=3),
    },
    description="dbt seed + run + test sur le Data Warehouse RH",
    schedule_interval=None,
    start_date=datetime(2025, 1, 1),
    catchup=False,
    tags=["rh", "dbt"],
) as dag:
    dbt_seed = BashOperator(
        task_id="dbt_seed",
        bash_command=f"cd {DBT_DIR} && {env_prefix()} dbt seed --profiles-dir .",
    )

    dbt_snapshot = BashOperator(
        task_id="dbt_snapshot",
        bash_command=f"cd {DBT_DIR} && {env_prefix()} dbt snapshot --profiles-dir .",
    )

    dbt_run = BashOperator(
        task_id="dbt_run",
        bash_command=f"cd {DBT_DIR} && {env_prefix()} dbt run --profiles-dir .",
    )

    dbt_test = BashOperator(
        task_id="dbt_test",
        bash_command=f"cd {DBT_DIR} && {env_prefix()} dbt test --profiles-dir .",
    )

    dbt_seed >> dbt_snapshot >> dbt_run >> dbt_test
