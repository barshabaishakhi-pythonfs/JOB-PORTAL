from rest_framework.permissions import BasePermission


class IsJobOwnerOrAdmin(BasePermission):
    message = "You can only manage your own job postings."

    def has_object_permission(self, request, view, obj):
        return request.user.is_admin_role or obj.recruiter_id == request.user.id
