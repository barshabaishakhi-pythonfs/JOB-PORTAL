from rest_framework.permissions import BasePermission


class IsSeeker(BasePermission):
    message = "Only job seekers can perform this action."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == "seeker")


class IsRecruiter(BasePermission):
    message = "Only recruiters can perform this action."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == "recruiter")


class IsAdminRole(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.is_admin_role)


class IsRecruiterOrAdmin(BasePermission):
    message = "Only recruiters and administrators can perform this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user.is_authenticated and (user.role == "recruiter" or user.is_admin_role)
        )
