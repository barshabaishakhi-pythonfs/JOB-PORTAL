"""Query-string filtering for job listings."""
from django.db.models import F, Q
from rest_framework.exceptions import ValidationError

ORDERING = {
    "newest": ["-created_at", "-id"],
    "oldest": ["created_at", "id"],
    "salary_high": [F("salary_max").desc(nulls_last=True), "-id"],
    "salary_low": [F("salary_min").asc(nulls_last=True), "-id"],
}


def parse_positive_int(value, name):
    # The length check keeps huge numbers from overflowing the database integer type.
    if not (value.isascii() and value.isdigit()) or len(value) > 10:
        raise ValidationError({name: "Must be a positive whole number."})
    return int(value)


def filter_jobs(queryset, params):
    search = params.get("search", "").strip()
    if search:
        queryset = queryset.filter(
            Q(title__icontains=search)
            | Q(company__icontains=search)
            | Q(skills__icontains=search)
            | Q(description__icontains=search)
        )
    location = params.get("location", "").strip()
    if location:
        queryset = queryset.filter(location__icontains=location)
    for field in ("job_type", "work_mode", "experience_level"):
        if params.get(field):
            queryset = queryset.filter(**{field: params[field]})
    if params.get("min_salary"):
        minimum = parse_positive_int(params["min_salary"], "min_salary")
        queryset = queryset.filter(
            Q(salary_max__gte=minimum)
            | Q(salary_max__isnull=True, salary_min__gte=minimum)
        )
    return queryset.order_by(*ORDERING.get(params.get("ordering"), ORDERING["newest"]))
