from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool

from app.config import settings

MAX_BYTES = 5 * 1024 * 1024


def encode_photo(content: bytes) -> bytes:
    try:
        with Image.open(BytesIO(content), formats=["JPEG", "PNG", "WEBP"]) as source:
            if source.width * source.height > 16_000_000 or getattr(source, "is_animated", False):
                raise HTTPException(422, "Choose a still image up to 16 megapixels")
            source.thumbnail((1600, 1600))
            photo = ImageOps.exif_transpose(source).convert("RGBA")
            photo.info.clear()
            output = BytesIO()
            photo.save(output, "WEBP", quality=88)
            return output.getvalue()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "Upload a valid JPEG, PNG or WebP photo") from exc


async def store_photo(upload: UploadFile) -> Path:
    content = await upload.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(413, "Photos must be 5 MB or smaller")
    encoded = await run_in_threadpool(encode_photo, content)
    path = Path(settings.product_image_dir) / f"{uuid4().hex}.webp"
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        await run_in_threadpool(path.write_bytes, encoded)
    except OSError as exc:
        raise HTTPException(503, "Product photo storage is unavailable") from exc
    return path
