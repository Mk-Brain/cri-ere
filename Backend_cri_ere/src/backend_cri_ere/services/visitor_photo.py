import logging
from urllib.parse import quote
from uuid import uuid4

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from backend_cri_ere.core.config import settings

logger = logging.getLogger(__name__)
MAX_VISITOR_PHOTO_SIZE = 5 * 1024 * 1024
IMAGE_SIGNATURES = (
    (b"\x89PNG\r\n\x1a\n", "image/png", "png"),
    (b"\xff\xd8\xff", "image/jpeg", "jpg"),
    (b"GIF87a", "image/gif", "gif"),
    (b"GIF89a", "image/gif", "gif"),
)

s3_client = boto3.client(
    "s3",
    endpoint_url=settings.STORAGE_BUCKET_URL,
    aws_access_key_id=settings.STORAGE_ACCESS_KEY_ID,
    aws_secret_access_key=settings.STORAGE_ACCESS_KEY,
    region_name=settings.STORAGE_REGION,
)


class VisitorPhotoTooLargeError(ValueError):
    pass


class UnsupportedVisitorPhotoError(ValueError):
    pass


class VisitorPhotoStorageError(RuntimeError):
    pass


def _detect_image_type(content: bytes) -> tuple[str, str] | None:
    for signature, content_type, extension in IMAGE_SIGNATURES:
        if content.startswith(signature):
            return content_type, extension
    if (
        len(content) >= 12
        and content.startswith(b"RIFF")
        and content[8:12] == b"WEBP"
    ):
        return "image/webp", "webp"
    return None


def store_visitor_photo(visitor_id: int, content: bytes) -> str:
    if len(content) > MAX_VISITOR_PHOTO_SIZE:
        raise VisitorPhotoTooLargeError("La photo doit peser 5 Mo maximum.")

    detected_type = _detect_image_type(content)
    if detected_type is None:
        raise UnsupportedVisitorPhotoError(
            "Format photo non pris en charge. Utilisez JPEG, PNG, GIF ou WebP."
        )
    content_type, extension = detected_type
    object_key = f"visiteurs/{visitor_id}/{uuid4().hex}.{extension}"

    try:
        s3_client.put_object(
            Bucket=settings.STORAGE_BUCKET_NAME,
            Key=object_key,
            Body=content,
            ContentType=content_type,
            CacheControl="public, max-age=31536000, immutable",
        )
    except (BotoCoreError, ClientError) as error:
        logger.exception("Failed to upload visitor photo to object storage")
        raise VisitorPhotoStorageError(
            "Le stockage de la photo est temporairement indisponible."
        ) from error

    return (
        f"{settings.STORAGE_BUCKET_URL.rstrip('/')}/"
        f"{quote(settings.STORAGE_BUCKET_NAME, safe='')}/"
        f"{quote(object_key, safe='/')}"
    )
