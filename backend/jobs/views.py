from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Q
from django.http import FileResponse
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsAdminRole, IsRecruiter, IsRecruiterOrAdmin, IsSeeker

from .filters import filter_jobs, parse_positive_int
from .models import Application, Job, StatusHistory
from .permissions import IsJobOwnerOrAdmin
from .serializers import (
    ApplicationSerializer,
    ApplySerializer,
    JobSerializer,
    StatusUpdateSerializer,
)


class JobViewSet(viewsets.ModelViewSet):
    serializer_class = JobSerializer
    lookup_value_regex = r"[0-9]+"
    http_method_names = ["get", "post", "put", "patch", "delete", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            classes = [AllowAny]
        elif self.action in ("create", "mine"):
            classes = [IsRecruiter]
        elif self.action == "apply":
            classes = [IsSeeker]
        else:
            classes = [IsAuthenticated, IsJobOwnerOrAdmin]
        return [permission() for permission in classes]

    def get_queryset(self):
        user = self.request.user
        queryset = Job.objects.select_related("recruiter").annotate(
            applications_count=Count("applications")
        ).order_by("-created_at", "-id")
        if user.is_authenticated and user.role == "seeker":
            queryset = queryset.annotate(
                has_applied=Exists(
                    Application.objects.filter(job=OuterRef("pk"), applicant=user)
                )
            )

        public = Q(is_active=True, recruiter__is_active=True)
        params = self.request.query_params

        if self.action == "mine":
            queryset = queryset.filter(recruiter=user)
            return filter_jobs(queryset, params)
        if self.action == "list":
            is_admin = user.is_authenticated and user.is_admin_role
            if not (is_admin and params.get("all") == "true"):
                queryset = queryset.filter(public)
            return filter_jobs(queryset, params)

        if not user.is_authenticated:
            return queryset.filter(public)
        if user.is_admin_role:
            return queryset
        applied_ids = Application.objects.filter(applicant=user).values("job_id")
        return queryset.filter(public | Q(recruiter=user) | Q(pk__in=applied_ids))

    def perform_create(self, serializer):
        company = serializer.validated_data.get("company") or self.request.user.company_name
        if not company:
            raise ValidationError({"company": "Company name is required."})
        serializer.save(recruiter=self.request.user, company=company)

    @action(detail=False, methods=["get"])
    def mine(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def apply(self, request, pk=None):
        job = self.get_object()
        serializer = ApplySerializer(data=request.data, context={"request": request, "job": job})
        serializer.is_valid(raise_exception=True)
        application = serializer.save()
        return Response(
            ApplicationSerializer(application).data, status=status.HTTP_201_CREATED
        )


class ApplicationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = ApplicationSerializer
    lookup_value_regex = r"[0-9]+"

    def get_permissions(self):
        if self.action == "destroy":
            classes = [IsAdminRole]
        elif self.action == "set_status":
            classes = [IsRecruiterOrAdmin]
        elif self.action == "withdraw":
            classes = [IsSeeker]
        else:
            classes = [IsAuthenticated]
        return [permission() for permission in classes]

    def get_queryset(self):
        """Scope every query to what the current user is allowed to see."""
        user = self.request.user
        queryset = Application.objects.select_related("job", "applicant").prefetch_related(
            "history"
        ).order_by("-created_at", "-id")
        if not user.is_admin_role:
            if user.role == "recruiter":
                queryset = queryset.filter(job__recruiter=user)
            else:
                queryset = queryset.filter(applicant=user)

        if self.action == "list":
            params = self.request.query_params
            if params.get("status"):
                queryset = queryset.filter(status=params["status"])
            if params.get("job"):
                queryset = queryset.filter(job_id=parse_positive_int(params["job"], "job"))
            search = params.get("search", "").strip()
            if search:
                queryset = queryset.filter(
                    Q(applicant__full_name__icontains=search)
                    | Q(applicant__email__icontains=search)
                    | Q(job__title__icontains=search)
                )
        return queryset

    def _change_status(self, application, new_status):
        with transaction.atomic():
            application.status = new_status
            application.save(update_fields=["status", "updated_at"])
            StatusHistory.objects.create(
                application=application, status=new_status, changed_by=self.request.user
            )
        # Reload so the prefetched history includes the new entry.
        return Response(ApplicationSerializer(self.get_object()).data)

    @action(detail=True, methods=["patch"], url_path="status")
    def set_status(self, request, pk=None):
        application = self.get_object()
        serializer = StatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        if application.status == Application.Status.WITHDRAWN:
            raise ValidationError({"detail": "The candidate withdrew this application."})
        if application.status == new_status:
            return Response(ApplicationSerializer(application).data)
        return self._change_status(application, new_status)

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        application = self.get_object()
        final = (Application.Status.WITHDRAWN, Application.Status.REJECTED,
                 Application.Status.OFFERED)
        if application.status in final:
            raise ValidationError({"detail": "This application can no longer be withdrawn."})
        return self._change_status(application, Application.Status.WITHDRAWN)

    @action(detail=True, methods=["get"])
    def resume(self, request, pk=None):
        application = self.get_object()  # 404 for anyone not allowed to see it
        try:
            handle = application.resume.open("rb")
        except (FileNotFoundError, ValueError):
            raise NotFound("The resume file is missing.")
        return FileResponse(
            handle,
            as_attachment=True,
            filename=application.original_filename,
            content_type="application/pdf",
        )


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.is_admin_role:
            cards = [
                ("Users", User.objects.count()),
                ("Recruiters", User.objects.filter(role="recruiter").count()),
                ("Jobs", Job.objects.count()),
                ("Applications", Application.objects.count()),
            ]
        elif user.role == "recruiter":
            jobs = Job.objects.filter(recruiter=user)
            applications = Application.objects.filter(job__recruiter=user)
            cards = [
                ("Job postings", jobs.count()),
                ("Open jobs", jobs.filter(is_active=True).count()),
                ("Applicants", applications.count()),
                ("Awaiting review", applications.filter(status="applied").count()),
            ]
        else:
            applications = Application.objects.filter(applicant=user)
            cards = [
                ("Applications", applications.count()),
                ("In progress", applications.exclude(
                    status__in=["offered", "rejected", "withdrawn"]).count()),
                ("Interviews", applications.filter(status="interview").count()),
                ("Offers", applications.filter(status="offered").count()),
            ]
        return Response({"cards": [{"label": label, "value": value} for label, value in cards]})
