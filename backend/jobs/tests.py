import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import User

from .models import Application, Job

PASSWORD = "Str0ng!Passw0rd"
PDF = b"%PDF-1.4\n%test file\n%%EOF\n"
MEDIA = tempfile.mkdtemp()


def pdf_file(content=PDF, name="cv.pdf"):
    return SimpleUploadedFile(name, content, content_type="application/pdf")


@override_settings(MEDIA_ROOT=MEDIA)
class JobPortalTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        def make(email, role, **extra):
            return User.objects.create_user(
                email, PASSWORD, role=role, full_name=email.split("@")[0], **extra
            )

        self.recruiter = make("r1@example.com", "recruiter", company_name="Acme")
        self.other = make("r2@example.com", "recruiter", company_name="Globex")
        self.seeker = make("s1@example.com", "seeker")
        self.seeker2 = make("s2@example.com", "seeker")
        self.job = Job.objects.create(
            recruiter=self.recruiter, title="Django Developer", company="Acme",
            location="Pune", description="Build APIs with Django and DRF every day.",
            salary_min=500000, salary_max=900000, work_mode="remote",
        )

    def auth(self, user):
        self.client.force_authenticate(user)

    def apply(self, user, upload=None):
        self.auth(user)
        return self.client.post(
            f"/api/jobs/{self.job.pk}/apply/",
            {"resume": upload or pdf_file(), "cover_letter": "Hello"},
            format="multipart",
        )

    def job_payload(self, **overrides):
        return {"title": "React Developer", "location": "Delhi",
                "description": "Create delightful interfaces using React and CSS.",
                **overrides}

    def test_public_can_search_and_filter_jobs(self):
        response = self.client.get("/api/jobs/?search=django&work_mode=remote&location=pune")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(self.client.get("/api/jobs/?min_salary=1000000").data["count"], 0)
        self.assertEqual(self.client.get("/api/jobs/?min_salary=abc").status_code, 400)

    def test_recruiter_crud(self):
        self.auth(self.recruiter)
        created = self.client.post("/api/jobs/", self.job_payload(), format="json")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["company"], "Acme")
        url = f"/api/jobs/{created.data['id']}/"
        edited = self.client.patch(url, {"title": "Senior React Developer"}, format="json")
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(self.client.delete(url).status_code, 204)

    def test_salary_range_validated(self):
        self.auth(self.recruiter)
        response = self.client.post(
            "/api/jobs/", self.job_payload(salary_min=10, salary_max=5), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_role_restrictions(self):
        self.auth(self.seeker)
        self.assertEqual(
            self.client.post("/api/jobs/", self.job_payload(), format="json").status_code, 403
        )
        self.assertEqual(self.apply(self.recruiter).status_code, 403)
        self.auth(self.other)
        self.assertEqual(self.client.delete(f"/api/jobs/{self.job.pk}/").status_code, 403)

    def test_apply_once_with_pdf(self):
        response = self.apply(self.seeker)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], "applied")
        self.assertEqual(self.apply(self.seeker).status_code, 400)

    def test_invalid_resumes_rejected(self):
        self.assertEqual(self.apply(self.seeker, pdf_file(b"not a pdf")).status_code, 400)
        self.assertEqual(self.apply(self.seeker, pdf_file(name="cv.exe")).status_code, 400)
        big = pdf_file(PDF + b"0" * (5 * 1024 * 1024))
        self.assertEqual(self.apply(self.seeker, big).status_code, 400)
        self.assertEqual(Application.objects.count(), 0)

    def test_closed_job_rejects_applications(self):
        self.apply(self.seeker)
        Job.objects.filter(pk=self.job.pk).update(is_active=False)
        # Someone who never applied cannot even see the closed job.
        self.assertEqual(self.apply(self.seeker2).status_code, 404)
        self.assertEqual(self.apply(self.seeker).status_code, 400)

    def test_status_tracking(self):
        application_id = self.apply(self.seeker).data["id"]
        url = f"/api/applications/{application_id}/status/"

        self.assertEqual(
            self.client.patch(url, {"status": "offered"}, format="json").status_code, 403
        )
        self.auth(self.other)
        self.assertEqual(
            self.client.patch(url, {"status": "offered"}, format="json").status_code, 404
        )
        self.auth(self.recruiter)
        updated = self.client.patch(url, {"status": "shortlisted"}, format="json")
        self.assertEqual(updated.status_code, 200)
        self.assertEqual([h["status"] for h in updated.data["history"]],
                         ["applied", "shortlisted"])
        self.auth(self.seeker)
        listing = self.client.get("/api/applications/")
        self.assertEqual(listing.data["results"][0]["status"], "shortlisted")
        withdrawn = self.client.post(f"/api/applications/{application_id}/withdraw/")
        self.assertEqual(withdrawn.data["status"], "withdrawn")
        self.auth(self.recruiter)
        self.assertEqual(
            self.client.patch(url, {"status": "interview"}, format="json").status_code, 400
        )

    def test_resume_download_is_private(self):
        application_id = self.apply(self.seeker).data["id"]
        url = f"/api/applications/{application_id}/resume/"
        for user in (self.seeker, self.recruiter):
            self.auth(user)
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(b"".join(response.streaming_content), PDF)
            response.close()
        for user in (self.seeker2, self.other):
            self.auth(user)
            self.assertEqual(self.client.get(url).status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(url).status_code, 401)

    def test_dashboard_stats(self):
        self.apply(self.seeker)
        self.auth(self.recruiter)
        cards = self.client.get("/api/dashboard/stats/").data["cards"]
        self.assertEqual({c["label"]: c["value"] for c in cards}["Applicants"], 1)
