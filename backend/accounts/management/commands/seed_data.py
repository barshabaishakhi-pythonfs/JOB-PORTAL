"""Load demo users, jobs and applications. Safe to run more than once."""
import os

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from jobs.models import Application, Job, StatusHistory

PASSWORD = os.getenv("SEED_PASSWORD", "Demo@12345")


def sample_pdf(name):
    """Build a small, valid one-page PDF without third-party libraries."""
    safe = name.replace("\\", "").replace("(", "").replace(")", "")
    stream = f"BT /F1 20 Tf 72 720 Td (Sample resume - {safe}) Tj ET".encode("latin-1", "replace")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref = len(output)
    output += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    output += b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    output += b"trailer\n<< /Size %d /Root 1 0 R >>\n" % (len(objects) + 1)
    output += b"startxref\n%d\n%%%%EOF\n" % xref
    return bytes(output)


# title, location, type, mode, level, min salary, max salary, skills, recruiter index
JOBS = [
    ("Python Django Developer", "Bengaluru", "full_time", "hybrid", "mid", 900000, 1500000,
     "Python, Django, REST, PostgreSQL", 0),
    ("React Frontend Engineer", "Pune", "full_time", "remote", "mid", 800000, 1400000,
     "React, JavaScript, CSS, Vite", 0),
    ("Full Stack Developer Intern", "Hyderabad", "internship", "onsite", "entry", 240000, 360000,
     "Python, React, Git", 0),
    ("Senior Backend Engineer", "Bengaluru", "full_time", "remote", "senior", 2200000, 3200000,
     "Python, Django, Redis, AWS", 0),
    ("QA Automation Engineer", "Chennai", "full_time", "onsite", "mid", 700000, 1100000,
     "Selenium, Pytest, CI/CD", 0),
    ("Data Analyst", "Mumbai", "full_time", "hybrid", "entry", 500000, 800000,
     "SQL, Python, Excel", 1),
    ("DevOps Engineer", "Delhi NCR", "contract", "remote", "senior", 1800000, 2600000,
     "Docker, Kubernetes, Linux", 1),
    ("UI/UX Designer", "Pune", "contract", "hybrid", "mid", 700000, 1200000,
     "Figma, Prototyping, Research", 1),
    ("Technical Content Writer", "Remote", "part_time", "remote", "entry", 300000, 450000,
     "Writing, SEO, Markdown", 1),
    ("Engineering Manager", "Hyderabad", "full_time", "hybrid", "senior", 3500000, 4800000,
     "Leadership, Architecture, Agile", 1),
]


class Command(BaseCommand):
    help = "Create demo accounts, jobs and applications."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow when DEBUG is off.")

    def user(self, email, full_name, role, company=""):
        user = User.objects.filter(email=email).first()
        if user:
            return user
        extra = {"full_name": full_name, "company_name": company}
        if role == "admin":
            return User.objects.create_superuser(email, PASSWORD, **extra)
        return User.objects.create_user(email, PASSWORD, role=role, **extra)

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not os.getenv("SEED_PASSWORD"):
            raise CommandError("Set SEED_PASSWORD before loading demo data on a live site.")

        self.user("admin@example.com", "Site Admin", "admin")
        recruiters = [
            self.user("recruiter@example.com", "Priya Sharma", "recruiter", "Nimbus Labs"),
            self.user("recruiter2@example.com", "Arjun Mehta", "recruiter", "BrightPath Digital"),
        ]
        seekers = [
            self.user("seeker@example.com", "Rahul Verma", "seeker"),
            self.user("seeker2@example.com", "Ananya Iyer", "seeker"),
        ]

        jobs = []
        for title, location, job_type, mode, level, low, high, skills, owner in JOBS:
            recruiter = recruiters[owner]
            job, _ = Job.objects.get_or_create(
                title=title,
                recruiter=recruiter,
                defaults={
                    "company": recruiter.company_name,
                    "location": location,
                    "job_type": job_type,
                    "work_mode": mode,
                    "experience_level": level,
                    "salary_min": low,
                    "salary_max": high,
                    "skills": skills,
                    "description": (
                        f"{recruiter.company_name} is hiring a {title}.\n\n"
                        "What you will do:\n"
                        "- Build and ship features with a small, supportive team\n"
                        "- Take part in code and design reviews\n\n"
                        f"Skills we look for: {skills}."
                    ),
                },
            )
            jobs.append(job)

        samples = [(0, 0, "shortlisted"), (1, 0, "applied"), (5, 0, "interview"),
                   (0, 1, "under_review"), (1, 1, "applied")]
        for job_index, seeker_index, state in samples:
            job, seeker = jobs[job_index], seekers[seeker_index]
            if Application.objects.filter(job=job, applicant=seeker).exists():
                continue
            application = Application(
                job=job,
                applicant=seeker,
                status=state,
                original_filename=f"{seeker.full_name.replace(' ', '_')}_Resume.pdf",
                cover_letter="I would love to join your team and contribute from day one.",
            )
            application.resume.save("resume.pdf", ContentFile(sample_pdf(seeker.full_name)),
                                    save=False)
            application.save()
            StatusHistory.objects.create(application=application, status="applied",
                                         changed_by=seeker)
            if state != "applied":
                StatusHistory.objects.create(application=application, status=state,
                                             changed_by=job.recruiter)

        self.stdout.write(self.style.SUCCESS("Demo data ready."))
        for email in ["admin@example.com", "recruiter@example.com", "recruiter2@example.com",
                      "seeker@example.com", "seeker2@example.com"]:
            self.stdout.write(f"  {email}")
