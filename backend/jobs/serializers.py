from django.db import IntegrityError, transaction
from rest_framework import serializers

from .models import Application, Job, StatusHistory
from .validators import validate_resume


class JobSerializer(serializers.ModelSerializer):
    recruiter_id = serializers.IntegerField(source="recruiter.id", read_only=True)
    job_type_label = serializers.CharField(source="get_job_type_display", read_only=True)
    work_mode_label = serializers.CharField(source="get_work_mode_display", read_only=True)
    experience_level_label = serializers.CharField(
        source="get_experience_level_display", read_only=True
    )
    company = serializers.CharField(max_length=120, required=False)
    salary_min = serializers.IntegerField(
        min_value=0, max_value=1_000_000_000, required=False, allow_null=True
    )
    salary_max = serializers.IntegerField(
        min_value=0, max_value=1_000_000_000, required=False, allow_null=True
    )
    applications_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = [
            "id", "recruiter_id", "title", "company", "location", "job_type", "job_type_label",
            "work_mode", "work_mode_label", "experience_level", "experience_level_label",
            "salary_min", "salary_max", "skills", "description", "is_active", "created_at",
            "updated_at", "applications_count", "has_applied",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_applications_count(self, obj):
        """Applicant numbers are visible only to the job owner and administrators."""
        user = self.context["request"].user
        if user.is_authenticated and (user.is_admin_role or obj.recruiter_id == user.id):
            return getattr(obj, "applications_count", 0)
        return None

    def get_has_applied(self, obj):
        return bool(getattr(obj, "has_applied", False))

    def validate_title(self, value):
        if len(value) < 3:
            raise serializers.ValidationError("Title must be at least 3 characters.")
        return value

    def validate_description(self, value):
        if len(value) < 30:
            raise serializers.ValidationError("Description must be at least 30 characters.")
        return value

    def validate(self, attrs):
        low = attrs.get("salary_min", getattr(self.instance, "salary_min", None))
        high = attrs.get("salary_max", getattr(self.instance, "salary_max", None))
        if low is not None and high is not None and low > high:
            raise serializers.ValidationError(
                {"salary_max": "Maximum salary must be at least the minimum salary."}
            )
        return attrs


class StatusHistorySerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = StatusHistory
        fields = ["status", "status_label", "created_at"]


class ApplicationSerializer(serializers.ModelSerializer):
    """Read-only representation of an application."""

    status_label = serializers.CharField(source="get_status_display", read_only=True)
    job = serializers.SerializerMethodField()
    applicant = serializers.SerializerMethodField()
    history = StatusHistorySerializer(many=True, read_only=True)

    class Meta:
        model = Application
        fields = [
            "id", "job", "applicant", "original_filename", "cover_letter", "status",
            "status_label", "history", "created_at", "updated_at",
        ]

    def get_job(self, obj):
        job = obj.job
        return {"id": job.id, "title": job.title, "company": job.company,
                "location": job.location, "is_active": job.is_active}

    def get_applicant(self, obj):
        person = obj.applicant
        return {"id": person.id, "full_name": person.full_name, "email": person.email,
                "phone": person.phone}


class ApplySerializer(serializers.Serializer):
    resume = serializers.FileField(validators=[validate_resume])
    cover_letter = serializers.CharField(max_length=3000, required=False, allow_blank=True)

    def validate(self, attrs):
        job = self.context["job"]
        user = self.context["request"].user
        if not (job.is_active and job.recruiter.is_active):
            raise serializers.ValidationError("This job is no longer accepting applications.")
        if Application.objects.filter(job=job, applicant=user).exists():
            raise serializers.ValidationError("You have already applied for this job.")
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        upload = validated_data["resume"]
        application = Application(
            job=self.context["job"],
            applicant=user,
            resume=upload,
            original_filename=upload.name[-255:],
            cover_letter=validated_data.get("cover_letter", ""),
        )
        try:
            with transaction.atomic():
                application.save()
                StatusHistory.objects.create(
                    application=application, status=application.status, changed_by=user
                )
        except IntegrityError:
            # Two simultaneous submissions: the database constraint wins.
            application.resume.delete(save=False)
            raise serializers.ValidationError("You have already applied for this job.")
        return application


class StatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[c for c in Application.Status.choices if c[0] != Application.Status.WITHDRAWN]
    )
