import logging

from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import Application

logger = logging.getLogger(__name__)


@receiver(post_delete, sender=Application)
def delete_resume_file(sender, instance, **kwargs):
    """Remove the resume from disk when its application is deleted (incl. cascades)."""
    if not instance.resume:
        return
    try:
        instance.resume.delete(save=False)
    except OSError:
        logger.warning("Could not delete resume file %s", instance.resume.name)
