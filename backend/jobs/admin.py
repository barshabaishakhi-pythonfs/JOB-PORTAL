from django.contrib import admin

from .models import Application, Job, StatusHistory


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ["title", "company", "location", "job_type", "is_active", "created_at"]
    list_filter = ["is_active", "job_type", "work_mode", "experience_level"]
    search_fields = ["title", "company", "skills"]


class StatusHistoryInline(admin.TabularInline):
    model = StatusHistory
    extra = 0
    readonly_fields = ["status", "changed_by", "created_at"]
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ["applicant", "job", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["applicant__email", "job__title"]
    # Resumes are private and downloaded through the API, not linked from here.
    exclude = ["resume"]
    readonly_fields = ["job", "applicant", "original_filename", "cover_letter"]
    inlines = [StatusHistoryInline]

    def has_add_permission(self, request):
        return False

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if "status" in form.changed_data:
            StatusHistory.objects.create(
                application=obj, status=obj.status, changed_by=request.user
            )
