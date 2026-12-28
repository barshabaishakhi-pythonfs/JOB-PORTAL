from django.core.cache import cache
from rest_framework.test import APITestCase

from .models import User

PASSWORD = "Str0ng!Passw0rd"


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset login/register throttling between tests

    def register(self, **overrides):
        data = {"email": "new@example.com", "full_name": "New Person",
                "password": PASSWORD, "role": "seeker", **overrides}
        return self.client.post("/api/auth/register/", data, format="json")

    def test_register_returns_tokens_and_hashes_password(self):
        response = self.register()
        self.assertEqual(response.status_code, 201)
        self.assertIn("access", response.data)
        user = User.objects.get(email="new@example.com")
        self.assertNotEqual(user.password, PASSWORD)
        self.assertTrue(user.check_password(PASSWORD))

    def test_cannot_register_as_admin(self):
        self.assertEqual(self.register(role="admin").status_code, 400)

    def test_recruiter_requires_company_name(self):
        response = self.register(role="recruiter")
        self.assertEqual(response.status_code, 400)
        self.assertIn("company_name", response.data)

    def test_weak_password_rejected(self):
        response = self.register(password="12345678")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_duplicate_email_rejected_case_insensitively(self):
        self.register()
        self.assertEqual(self.register(email="NEW@example.com").status_code, 400)

    def test_login_refresh_logout(self):
        self.register()
        login = self.client.post(
            "/api/auth/login/", {"email": "New@Example.com", "password": PASSWORD}, format="json"
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data["user"]["role"], "seeker")
        refresh = login.data["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.client.credentials()

        logout = self.client.post("/api/auth/logout/", {"refresh": refresh}, format="json")
        self.assertEqual(logout.status_code, 204)
        reuse = self.client.post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(reuse.status_code, 401)

    def test_admin_endpoints_are_restricted(self):
        seeker = User.objects.create_user("s@example.com", PASSWORD, full_name="Seeker")
        admin = User.objects.create_superuser("a@example.com", PASSWORD, full_name="Admin")
        self.client.force_authenticate(seeker)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)
        self.client.force_authenticate(admin)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 200)
        own = self.client.patch(f"/api/admin/users/{admin.pk}/", {"is_active": False},
                                format="json")
        self.assertEqual(own.status_code, 403)
        other = self.client.patch(f"/api/admin/users/{seeker.pk}/", {"is_active": False},
                                  format="json")
        self.assertEqual(other.status_code, 200)
        seeker.refresh_from_db()
        self.assertFalse(seeker.is_active)
