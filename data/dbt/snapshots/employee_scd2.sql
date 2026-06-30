{% snapshot employee_scd2 %}

{{
    config(
      target_schema='core',
      unique_key='employee_id',
      strategy='check',
      check_cols=['first_name', 'last_name', 'nationality', 'job_key', 'department_key', 'status'],
      invalidate_hard_deletes=True,
    )
}}

SELECT * FROM {{ ref('stg_employee_dimensions') }}

{% endsnapshot %}
