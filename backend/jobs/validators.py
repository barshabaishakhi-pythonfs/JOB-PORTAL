from django.conf import settings
from rest_framework import serializers


def validate_resume(upload):
    """Accept only reasonably sized files that really look like PDFs."""
    if not upload.name.lower().endswith(".pdf"):
        raise serializers.ValidationError("Resume must be a PDF file.")
    if upload.size > settings.MAX_RESUME_SIZE:
        raise serializers.ValidationError("Resume must be 5 MB or smaller.")
    header = upload.read(5)
    upload.seek(0)
    if header != b"%PDF-":
        raise serializers.ValidationError("The file is not a valid PDF document.")
    return upload
